package com.example.bookingcore.payment;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.NotBlank;

public record PayRequest(
        @NotBlank(message = "is required")
        @JsonProperty("payment_token") String paymentToken) {
}