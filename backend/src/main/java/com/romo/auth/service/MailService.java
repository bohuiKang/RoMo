package com.romo.auth.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;

/**
 * 이메일 HTML 템플릿 발송 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MailService {

    private final JavaMailSender mailSender;
    private final SpringTemplateEngine templateEngine;

    /**
     * [회원가입 인증 코드 메일 발송]
     */
    @Async
    public void sendVerificationCode(String to, String code) {
        String subject = "[RoMo] 회원가입 인증 코드";

        Context context = new Context();
        context.setVariable("title", "회원가입 인증 코드");
        context.setVariable("description", "RoMo에 오신 것을 환영합니다!<br>아래 인증 코드를 입력하여 회원가입을 완료해 주세요.");
        context.setVariable("code", code);

        String content = templateEngine.process("mail/verification-code", context);
        sendHtmlMail(to, subject, content);
    }

    /**
     * [비밀번호 재설정 인증 코드 메일 발송]
     */
    @Async
    public void sendResetCode(String to, String code) {
        String subject = "[RoMo] 비밀번호 재설정 인증 코드";

        Context context = new Context();
        context.setVariable("title", "비밀번호 재설정");
        context.setVariable("description", "비밀번호 재설정을 위한 인증 코드입니다.");
        context.setVariable("code", code);

        String content = templateEngine.process("mail/verification-code", context);
        sendHtmlMail(to, subject, content);
    }

    /**
     * [임시 비밀번호 메일 발송]
     */
    @Async
    public void sendTemporaryPassword(String to, String tempPassword) {
        String subject = "[RoMo] 임시 비밀번호 발급 안내";

        Context context = new Context();
        context.setVariable("title", "임시 비밀번호 발급");
        context.setVariable("description", "비밀번호가 초기화되었습니다.<br>아래 임시 비밀번호로 로그인하신 후, 반드시 비밀번호를 변경해 주세요.");
        context.setVariable("code", tempPassword);

        String content = templateEngine.process("mail/verification-code", context);
        sendHtmlMail(to, subject, content);
    }

    /**
     * [문의 답변 알림 메일 발송]
     */
    @Async
    public void sendInquiryAnswerNotification(String to, String question, String answer) {
        String subject = "[RoMo] 문의하신 내용에 대한 답변이 등록되었습니다.";

        Context context = new Context();
        context.setVariable("question", question);
        context.setVariable("answer", answer);

        String content = templateEngine.process("mail/inquiry-answer", context);
        sendHtmlMail(to, subject, content);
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

}
