package com.example.bookingcore.pending;

import com.fasterxml.jackson.annotation.JsonProperty;

/** Only bookings need it. The human supplies the payment token, never the agent. */
public record ApproveRequest(
        @JsonProperty("payment_token") String paymentToken) {
}