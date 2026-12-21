package com.jsp.playme.web;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.jsp.playme.dto.UserDtos.ChangePasswordRequest;
import com.jsp.playme.dto.UserDtos.DeleteAccountRequest;
import com.jsp.playme.dto.UserDtos.UpdateProfileRequest;
import com.jsp.playme.dto.UserDtos.UserDto;
import com.jsp.playme.security.AuthUser;
import com.jsp.playme.service.UserService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/me")
public class UserController {

    private final UserService users;

    public UserController(UserService users) {
        this.users = users;
    }

    @GetMapping
    public UserDto me(@AuthenticationPrincipal AuthUser user) {
        return users.me(user.id());
    }

    @PutMapping
    public UserDto update(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody UpdateProfileRequest request) {
        return users.updateProfile(user.id(), request);
    }

    @PutMapping("/password")
    public ResponseEntity<Void> changePassword(@AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody ChangePasswordRequest request) {
        users.changePassword(user.id(), request);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> delete(@AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody DeleteAccountRequest request) {
        users.deleteAccount(user.id(), request.password());
        return ResponseEntity.noContent().build();
    }
}
