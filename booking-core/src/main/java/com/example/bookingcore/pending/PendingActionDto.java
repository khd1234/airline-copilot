package com.example.bookingcore.pending;

import java.time.LocalDateTime;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonProperty;

public record PendingActionDto(
        UUID id,
        String type,
        String status,
        String summary,
        @JsonProperty("quoted_amount_inr") int quotedAmountInr,
        String source,
        @JsonProperty("result_pnr") String resultPnr,
        @JsonProperty("failure_reason") String failureReason,
        @JsonProperty("created_at") LocalDateTime createdAt,
        @JsonProperty("expires_at") LocalDateTime expiresAt) {

    public static PendingActionDto from(PendingAction a) {
        return new PendingActionDto(
                a.getId(), a.getType().name(), a.getStatus().name(), a.getSummary(),
                a.getQuotedAmountInr(), a.getSource(), a.getResultPnr(),
                a.getFailureReason(), a.getCreatedAt(), a.getExpiresAt());
    }
}