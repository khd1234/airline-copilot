package com.example.bookingcore.payment;

import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonProperty;

public record PaymentDto(
        String type,
        String status,
        @JsonProperty("amount_inr") int amountInr,
        @JsonProperty("created_at") LocalDateTime createdAt,
        @JsonProperty("gateway_ref") String gatewayRef,
        @JsonProperty("failure_reason") String failureReason) {

    public static PaymentDto from(Payment payment) {
        return new PaymentDto(
                payment.getType().name(),
                payment.getStatus().name(),
                payment.getAmountInr(),
                payment.getCreatedAt(),
                payment.getGatewayRef(),
                payment.getFailureReason());
    }
}