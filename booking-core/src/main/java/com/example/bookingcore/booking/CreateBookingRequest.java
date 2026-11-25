package com.example.bookingcore.booking;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateBookingRequest(
        @NotBlank(message = "is required")
        @JsonProperty("flight_id") String flightId,

        @NotEmpty(message = "at least one passenger is required")
        @Size(max = 9, message = "at most 9 passengers per booking")
        @Valid
        List<PassengerRequest> passengers,

        @NotBlank(message = "is required")
        @Email(message = "must be a well-formed email address")
        @JsonProperty("contact_email") String contactEmail) {
}