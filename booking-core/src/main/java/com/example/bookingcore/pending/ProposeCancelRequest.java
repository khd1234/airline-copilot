package com.example.bookingcore.pending;

import jakarta.validation.constraints.NotBlank;

public record ProposeCancelRequest(
        @NotBlank(message = "is required") String pnr) {
}