package com.jsp.playme.web;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.jsp.playme.dto.AuthDtos.Availability;
import com.jsp.playme.dto.AuthDtos.AuthResponse;
import com.jsp.playme.dto.AuthDtos.ForgotPasswordRequest;
import com.jsp.playme.dto.AuthDtos.LoginRequest;
import com.jsp.playme.dto.AuthDtos.MessageResponse;
import com.jsp.playme.dto.AuthDtos.RefreshRequest;
import com.jsp.playme.dto.AuthDtos.RegisterRequest;
import com.jsp.playme.dto.AuthDtos.ResetPasswordRequest;
import com.jsp.playme.service.AuthService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.register(request));
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return auth.login(request);
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return auth.refresh(request.refreshToken());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@Valid @RequestBody RefreshRequest request) {
        auth.logout(request.refreshToken());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<MessageResponse> forgot(@Valid @RequestBody ForgotPasswordRequest request) {
        auth.forgotPassword(request.email());
        return ResponseEntity.accepted()
                .body(new MessageResponse("If that email is registered, a reset link is on its way."));
    }

    @PostMapping("/reset-password")
    public MessageResponse reset(@Valid @RequestBody ResetPasswordRequest request) {
        auth.resetPassword(request.token(), request.newPassword());
        return new MessageResponse("Your password has been updated. You can sign in now.");
    }

    /** Lets the sign-up form flag a taken email or mobile before submitting. */
    @GetMapping("/availability")
    public Availability availability(@RequestParam(required = false) String email,
            @RequestParam(required = false) String mobile) {
        return auth.availability(email, mobile);
    }
}
