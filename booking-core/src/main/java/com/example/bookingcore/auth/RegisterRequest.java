package com.example.bookingcore.auth;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "is required")
        @Email(message = "must be a well-formed email address")
        String email,

        // BCrypt only uses the first 72 bytes, so we cap the length there.
        @NotBlank(message = "is required")
        @Size(min = 8, max = 72, message = "must be 8 to 72 characters")
        String password,

        @NotBlank(message = "is required")
        @Size(max = 80, message = "must be at most 80 characters")
        @JsonProperty("full_name") String fullName) {
}