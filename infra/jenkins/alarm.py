import json
import os
import re
import sys


RULES = {
    "INFRA": [r"docker", r"compose", r"yaml", r"context canceled", r"nginx", r"certificate"],
    "AI": [r"uvicorn", r"fastapi", r"pydantic", r"ocr_engine", r"gemini", r"arq"],
    "BACKEND": [r"spring", r"gradle", r"junit", r"nullpointerexception", r"sqlexception"],
    "FRONTEND": [r"next\\.js", r"next build", r"npm", r"eslint", r"react"],
}

# 로그 내용을 분석하여 관련 팀을 감지하는 함수
def detect_team(log_content: str) -> str:
    for team, patterns in RULES.items():
        if any(re.search(pattern, log_content, re.IGNORECASE) for pattern in patterns):
            return team
    return "COMMON_OPS"

# 로그의 마지막 15줄을 요약하는 함수
def summarize_lines(log_content: str) -> str:
    lines = [line for line in log_content.splitlines() if line.strip()]
    if not lines:
        return "로그가 비어 있습니다."
    return "\n".join(lines[-15:])


def main() -> None:
    if len(sys.argv) != 5:
        raise SystemExit("usage: alarm.py <log_path> <job_name> <build_num> <build_url>")

    log_path, job_name, build_num, build_url = sys.argv[1:5]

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
            f"- 콘솔 로그: {build_url}console\n"
            f"- 최근 오류 요약:\n"
            f"```\n{summary}\n```"
        ),
    }

    payload_path = os.path.join(os.getcwd(), "mattermost_payload.json")
    with open(payload_path, "w", encoding="utf-8") as file:
        json.dump(payload, file, ensure_ascii=False)


if __name__ == "__main__":
    main()
