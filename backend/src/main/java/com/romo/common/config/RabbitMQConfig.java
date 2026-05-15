package com.romo.common.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.config.SimpleRabbitListenerContainerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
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
    public static final String OCR_DEAD_LETTER_ROUTING_KEY = OCR_ROUTING_KEY;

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
    public Binding ocrBinding(Queue ocrQueue, TopicExchange ocrExchange) {
        return BindingBuilder.bind(ocrQueue).to(ocrExchange).with(OCR_ROUTING_KEY);
    }

    @Bean
    public Queue ocrResponseQueue() {
        return new Queue(OCR_RESPONSE_QUEUE, true);
    }

    @Bean
    public Binding ocrResponseBinding(Queue ocrResponseQueue, TopicExchange ocrExchange) {
        return BindingBuilder.bind(ocrResponseQueue).to(ocrExchange).with(OCR_RESPONSE_ROUTING_KEY);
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
