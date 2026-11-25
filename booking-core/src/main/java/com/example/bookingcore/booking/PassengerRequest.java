package com.example.bookingcore.booking;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PassengerRequest(
        @NotBlank(message = "is required")
        @Size(max = 80, message = "must be at most 80 characters")
        @JsonProperty("full_name") String fullName) {
}