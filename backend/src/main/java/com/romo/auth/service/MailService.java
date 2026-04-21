package com.romo.auth.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * 이메일 HTML 템플릿 발송 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MailService {

    private final JavaMailSender mailSender;

    /**
     * [회원가입 인증 코드 메일 발송]
     */
    @Async
    public void sendVerificationCode(String to, String code) {
        String subject = "[RoMo] 회원가입 인증 코드";
        String content = createHtmlContent("회원가입 인증 코드", "RoMo에 오신 것을 환영합니다!<br>아래 인증 코드를 입력하여 회원가입을 완료해 주세요.", code);
        sendHtmlMail(to, subject, content);
    }

    /**
     * [비밀번호 재설정 인증 코드 메일 발송]
     */
    @Async
    public void sendResetCode(String to, String code) {
        String subject = "[RoMo] 비밀번호 재설정 인증 코드";
        String content = createHtmlContent("비밀번호 재설정", "비밀번호 재설정을 위한 인증 코드입니다.", code);
        sendHtmlMail(to, subject, content);
    }

    /**
     * [임시 비밀번호 메일 발송]
     */
    @Async
    public void sendTemporaryPassword(String to, String tempPassword) {
        String subject = "[RoMo] 임시 비밀번호 발급 안내";
        String content = createHtmlContent("임시 비밀번호 발급", "비밀번호가 초기화되었습니다.<br>아래 임시 비밀번호로 로그인하신 후, 반드시 비밀번호를 변경해 주세요.",
                tempPassword);
        sendHtmlMail(to, subject, content);
    }

    /**
     * [문의 답변 알림 메일 발송]
     */
    @Async
    public void sendInquiryAnswerNotification(String to, String question, String answer) {
        String subject = "[RoMo] 문의하신 내용에 대한 답변이 등록되었습니다.";
        String content = createInquiryHtmlContent(question, answer);
        sendHtmlMail(to, subject, content);
    }

    private String createInquiryHtmlContent(String question, String answer) {
        return "<!DOCTYPE html><html><body style=\"font-family: sans-serif;\">" +
                "<h2>문의 답변 안내</h2>" +
                "<p><strong>Q. 문의 내용:</strong><br>" + question + "</p>" +
                "<div style=\"background: #f9f9f9; padding: 15px; border-left: 4px solid #007bff;\">" +
                "<strong>A. 답변 내용:</strong><br>" + answer + "</div>" +
                "<p style=\"margin-top: 20px; color: #888;\">본 메일은 발신 전용입니다.</p>" +
                "</body></html>";
    }

    /**
     * [공통 HTML 메일 발송 로직]
     */
    private void sendHtmlMail(String to, String subject, String content) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(content, true); // true 설정으로 HTML 허용

            mailSender.send(message);
            log.debug("[메일발송] 발송 성공 - 수신자: {}", to);
        } catch (MessagingException e) {
            log.error("[메일발송] 발송 실패 - 수신자: {}, 오류: {}", to, e.getMessage());
            throw new RuntimeException("이메일 발송에 실패했습니다.", e);
        }
    }

    /**
     * [메일 HTML 템플릿 디자인]
     */
    private String createHtmlContent(String title, String description, String code) {
        return "<!DOCTYPE html>" +
                "<html>" +
                "<head><meta charset=\"UTF-8\"></head>" +
                "<body style=\"margin: 0; padding: 0; font-family: 'Pretendard', 'Apple SD Gothic Neo', sans-serif; background-color: #F5F5F5;\">"
                +
                "    <div style=\"max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05);\">"
                +
                "        <div style=\"padding: 40px; text-align: center; border-bottom: 1px solid #D9E0EA;\">" +
                "            <h1 style=\"display: inline-block; vertical-align: middle; color: #111F3D; margin: 0; font-size: 32px; font-weight: 800; letter-spacing: -1px;\">RoMo</h1>"
                +
                "        </div>" +
                "        <div style=\"padding: 40px 30px; text-align: center;\">" +
                "            <h2 style=\"color: #111F3D; margin-bottom: 20px;\">" + title + "</h2>" +
                "            <p style=\"color: #558f8b; font-size: 16px; line-height: 1.6; margin-bottom: 30px;\">"
                + description + "</p>" +
                "            <div style=\"background: #f0f7ff; border-radius: 12px; padding: 25px; margin: 20px 0; border: 1px solid #cce4ff;\">"
                +
                "                <div style=\"font-size: 32px; font-weight: bold; color: #007bff; letter-spacing: 5px;\">"
                + code + "</div>" +
                "            </div>" +
                "            <p style=\"color: #558f8b; font-size: 14px; margin-top: 30px; margin-bottom: 15px;\">이 코드는 <b>5분</b>간 유효합니다.</p>"
                +
                "        </div>" +
                "        <div style=\"padding: 0 30px 30px 30px;\">" +
                "            <div style=\"background: #F5F5F5; border-radius: 8px; padding: 15px; text-align: left;\">"
                +
                "                <p style=\"color: #A2A2A2; font-size: 12px; line-height: 1.6; margin: 0;\">" +
                "                    • 본인이 요청하지 않으셨다면 이 이메일을 무시해 주세요.<br>" +
                "                    • 본 내용을 타인에게 절대 공유하지 마세요." +
                "                </p>" +
                "            </div>" +
                "        </div>" +
                "        <div style=\"background: #ffffff; padding: 20px; text-align: center; border-top: 1px solid #D9E0EA;\">"
                +
                "            <p style=\"color: #A2A2A2; font-size: 12px; margin: 0;\">© 2026 RoMo. All rights reserved.</p>"
                +
                "        </div>" +
                "    </div>" +
                "</body>" +
                "</html>";
    }
}
