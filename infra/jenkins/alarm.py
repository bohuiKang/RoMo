import json
import os
import re
import sys


RULES = {
    "BACKEND": [r"spring", r"gradle", r"junit", r"nullpointerexception", r"sqlexception"],
    "FRONTEND": [r"next\.js", r"next build", r"npm", r"eslint", r"react"],
    "AI": [r"uvicorn", r"fastapi", r"pydantic", r"ocr_engine", r"gemini", r"arq"],
    "INFRA": [r"docker", r"compose", r"yaml", r"context canceled", r"nginx", r"certificate"],
}

STAGE_TEAMS = {
    "Backend Test": "BACKEND",
    "Frontend Build": "FRONTEND",
    "AI Build Check": "AI",
    "Infrastructure Check": "INFRA",
    "Deploy": "INFRA",
}

ERROR_PATTERNS = [
    r"module not found",
    r"can't resolve",
    r"error:",
    r"exception",
    r"failed",
    r"failure:",
    r"what went wrong",
]

HIGH_SIGNAL_ERROR_PATTERNS = [
    r"module not found",
    r"can't resolve",
    r"what went wrong",
    r"execution failed for task",
    r"there were failing tests",
    r"invaliduseofmatchersexception",
]


def sanitize_line(line: str) -> str:
    # Drop ANSI escape sequences and Jenkins console-note payload noise.
    line = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", line)
    return re.sub(r"\x1b\]8mha:[^\x1b]*\x1b\[0m", "", line)

def is_error_line(line: str) -> bool:
    patterns = HIGH_SIGNAL_ERROR_PATTERNS + ERROR_PATTERNS
    return any(re.search(pattern, line, re.IGNORECASE) for pattern in patterns)


def get_error_context(log_content: str, radius: int = 20) -> str:
    lines = [sanitize_line(line) for line in log_content.splitlines()]
    lines = [line for line in lines if line.strip()]

    for patterns in (HIGH_SIGNAL_ERROR_PATTERNS, ERROR_PATTERNS):
        for index, line in enumerate(lines):
            if any(re.search(pattern, line, re.IGNORECASE) for pattern in patterns):
                start = max(0, index - radius)
                end = min(len(lines), index + radius + 1)
                return "\n".join(lines[start:end])

    return log_content


def detect_failed_stage(log_content: str) -> str | None:
    current_stage = None

    for raw_line in log_content.splitlines():
        line = sanitize_line(raw_line)
        stage_match = re.search(r"\[Pipeline\] \{ \(([^)]+)\)", line)
        if stage_match:
            current_stage = stage_match.group(1)
            continue

        if current_stage in STAGE_TEAMS and is_error_line(line):
            return STAGE_TEAMS[current_stage]

    return None


# 로그 내용을 분석하여 관련 팀을 감지하는 함수
def detect_team(log_content: str) -> str:
    stage_team = detect_failed_stage(log_content)
    if stage_team:
        return stage_team

    error_context = get_error_context(log_content)
    for team, patterns in RULES.items():
        if any(re.search(pattern, error_context, re.IGNORECASE) for pattern in patterns):
            return team
    return "COMMON_OPS"

# 로그의 실제 실패 지점을 우선 요약하는 함수
def summarize_lines(log_content: str) -> str:
    lines = [sanitize_line(line) for line in log_content.splitlines()]
    lines = [line for line in lines if line.strip()]
    if not lines:
        return "로그가 비어 있습니다."

    matched_index = None
    for patterns in (HIGH_SIGNAL_ERROR_PATTERNS, ERROR_PATTERNS):
        for index, line in enumerate(lines):
            if any(re.search(pattern, line, re.IGNORECASE) for pattern in patterns):
                matched_index = index
                break
        if matched_index is not None:
            break

    if matched_index is None:
        return "\n".join(lines[-15:])

    start = max(0, matched_index - 3)
    end = min(len(lines), matched_index + 12)
    summary_lines = lines[start:end]

    return "\n".join(summary_lines[-15:])


def main() -> None:
    if len(sys.argv) != 6:
        raise SystemExit("usage: alarm.py <log_path> <job_name> <build_num> <branch> <build_url>")

    log_path, job_name, build_num, branch, build_url = sys.argv[1:6]

    with open(log_path, "r", encoding="utf-8", errors="replace") as file:
        log_content = file.read()

    target_team = detect_team(log_content)
    summary = summarize_lines(log_content)

    payload = {
        "username": "Jenkins-Analyzer",
        "icon_url": "https://jenkins.io/images/logos/jenkins/jenkins.png",
        "text": (
            f"### 🚨 [{target_team}] 빌드 실패\n"
            f"- 프로젝트: {job_name}\n"
            f"- 빌드 번호: #{build_num}\n"
            f"- 👉 브랜치: {branch}\n"
            f"- 콘솔 로그: {build_url}console\n"
            f"```\n{summary}\n```"
        ),
    }

    payload_path = os.path.join(os.getcwd(), "mattermost_payload.json")
    with open(payload_path, "w", encoding="utf-8") as file:
        json.dump(payload, file, ensure_ascii=False)


if __name__ == "__main__":
    main()
