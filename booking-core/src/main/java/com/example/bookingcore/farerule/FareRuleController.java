package com.example.bookingcore.farerule;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@Tag(name = "Fare rules", description = "Manage fare rules for different fare types")
public class FareRuleController {

    private final FareRuleService service;

    public FareRuleController(FareRuleService service) {
        this.service = service;
    }

    @GetMapping("/fare-rules/{fareType}")
    @Operation(summary = "Get fare rules", description = "Returns change, cancellation, and baggage terms for a fare type such as SAVER or FLEX.")
    @ApiResponse(responseCode = "404", description = "Fare type not found")
    public FareRuleDto get(@PathVariable String fareType) {
        return service.get(fareType);
    }
}
