package com.romo.common.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.config.SimpleRabbitListenerContainerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    public static final String OCR_QUEUE = "ocr.request.queue";
    public static final String OCR_RESPONSE_QUEUE = "ocr.response.queue";
    public static final String OCR_EXCHANGE = "ocr.exchange";
    public static final String OCR_ROUTING_KEY = "ocr.request.key";
    public static final String OCR_RESPONSE_ROUTING_KEY = "ocr.response.key";
    public static final String OCR_DEAD_LETTER_EXCHANGE = "ai.ocr.dlx";
    public static final String OCR_DEAD_LETTER_QUEUE = "ocr.dlq";
    public static final String OCR_DEAD_LETTER_ROUTING_KEY = "ocr.dead";

    // STT Constants
    public static final String STT_QUEUE = "stt.request.queue";
    public static final String STT_RESPONSE_QUEUE = "stt.response.queue";
    public static final String STT_EXCHANGE = "ai.stt.exchange";
    public static final String STT_ROUTING_KEY = "stt.request";
    public static final String STT_RESPONSE_ROUTING_KEY = "stt.response";
    public static final String STT_DEAD_LETTER_EXCHANGE = "ai.stt.dlx";
    public static final String STT_DEAD_LETTER_QUEUE = "stt.dlq";
    public static final String STT_DEAD_LETTER_ROUTING_KEY = "stt.dead";

    @Bean
    public Queue ocrQueue() {
        return QueueBuilder.durable(OCR_QUEUE)
                .deadLetterExchange(OCR_DEAD_LETTER_EXCHANGE)
                .deadLetterRoutingKey(OCR_DEAD_LETTER_ROUTING_KEY)
                .build();
    }

    @Bean
    public TopicExchange ocrExchange() {
        return new TopicExchange(OCR_EXCHANGE);
    }

    @Bean
    public DirectExchange ocrDeadLetterExchange() {
        return new DirectExchange(OCR_DEAD_LETTER_EXCHANGE);
    }

    @Bean
    public Queue ocrDeadLetterQueue() {
        return new Queue(OCR_DEAD_LETTER_QUEUE, true);
    }

    @Bean
    public Binding ocrDeadLetterBinding(
            @Qualifier("ocrDeadLetterQueue") Queue ocrDeadLetterQueue,
            @Qualifier("ocrDeadLetterExchange") DirectExchange ocrDeadLetterExchange
    ) {
        return BindingBuilder.bind(ocrDeadLetterQueue).to(ocrDeadLetterExchange).with(OCR_DEAD_LETTER_ROUTING_KEY);
    }

    @Bean
    public Binding ocrBinding(
            @Qualifier("ocrQueue") Queue ocrQueue,
            @Qualifier("ocrExchange") TopicExchange ocrExchange
    ) {
        return BindingBuilder.bind(ocrQueue).to(ocrExchange).with(OCR_ROUTING_KEY);
    }

    @Bean
    public Queue ocrResponseQueue() {
        return new Queue(OCR_RESPONSE_QUEUE, true);
    }

    @Bean
    public Binding ocrResponseBinding(
            @Qualifier("ocrResponseQueue") Queue ocrResponseQueue,
            @Qualifier("ocrExchange") TopicExchange ocrExchange
    ) {
        return BindingBuilder.bind(ocrResponseQueue).to(ocrExchange).with(OCR_RESPONSE_ROUTING_KEY);
    }

    // STT Beans
    @Bean
    public Queue sttQueue() {
        return QueueBuilder.durable(STT_QUEUE)
                .deadLetterExchange(STT_DEAD_LETTER_EXCHANGE)
                .deadLetterRoutingKey(STT_DEAD_LETTER_ROUTING_KEY)
                .build();
    }

    @Bean
    public TopicExchange sttExchange() {
        return new TopicExchange(STT_EXCHANGE);
    }

    @Bean
    public DirectExchange sttDeadLetterExchange() {
        return new DirectExchange(STT_DEAD_LETTER_EXCHANGE);
    }

    @Bean
    public Queue sttDeadLetterQueue() {
        return new Queue(STT_DEAD_LETTER_QUEUE, true);
    }

    @Bean
    public Binding sttDeadLetterBinding(
            @Qualifier("sttDeadLetterQueue") Queue sttDeadLetterQueue,
            @Qualifier("sttDeadLetterExchange") DirectExchange sttDeadLetterExchange
    ) {
        return BindingBuilder.bind(sttDeadLetterQueue).to(sttDeadLetterExchange).with(STT_DEAD_LETTER_ROUTING_KEY);
    }

    @Bean
    public Binding sttBinding(
            @Qualifier("sttQueue") Queue sttQueue,
            @Qualifier("sttExchange") TopicExchange sttExchange
    ) {
        // TODO(ai): AI STT worker must consume stt.request.queue and publish results to stt.response.queue.
        return BindingBuilder.bind(sttQueue).to(sttExchange).with(STT_ROUTING_KEY);
    }

    @Bean
    public Queue sttResponseQueue() {
        return new Queue(STT_RESPONSE_QUEUE, true);
    }

    @Bean
    public Binding sttResponseBinding(
            @Qualifier("sttResponseQueue") Queue sttResponseQueue,
            @Qualifier("sttExchange") TopicExchange sttExchange
    ) {
        return BindingBuilder.bind(sttResponseQueue).to(sttExchange).with(STT_RESPONSE_ROUTING_KEY);
    }

    @Bean
    public MessageConverter messageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    // Request 전송용 RabbitTemplate
    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory) {
        RabbitTemplate rabbitTemplate = new RabbitTemplate(connectionFactory);
        rabbitTemplate.setMessageConverter(messageConverter());
        return rabbitTemplate;
    }

    @Bean
    public SimpleRabbitListenerContainerFactory rabbitListenerContainerFactory(
            ConnectionFactory connectionFactory,
            MessageConverter messageConverter,
            @Value("${spring.rabbitmq.listener.simple.auto-startup:true}") boolean autoStartup
    ) {
        SimpleRabbitListenerContainerFactory factory = new SimpleRabbitListenerContainerFactory();
        factory.setConnectionFactory(connectionFactory);
        factory.setMessageConverter(messageConverter);
        factory.setAutoStartup(autoStartup);
        return factory;
    }
}
