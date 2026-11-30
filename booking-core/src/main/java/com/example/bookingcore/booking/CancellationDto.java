package com.example.bookingcore.booking;

import com.fasterxml.jackson.annotation.JsonProperty;

/** Used for both the quote (nothing changed) and the result of a cancel. */
public record CancellationDto(
        String pnr,
        String status,
        @JsonProperty("refund_inr") int refundInr,
        @JsonProperty("cancellation_fee_inr") int cancellationFeeInr,
        String explanation) {
}