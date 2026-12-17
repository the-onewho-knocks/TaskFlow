package com.taskmanager.controller;

import com.taskmanager.service.PracticeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/practice/progress")
@RequiredArgsConstructor
public class PracticeController {

    private final PracticeService practiceService;

    @GetMapping
    public Map<String, Instant> getProgress(Principal user) {
        return practiceService.getProgress(user.getName());
    }

    @PutMapping("/{problemId}")
    public Map<String, Instant> markSolved(Principal user, @PathVariable String problemId) {
        return Map.of("completedAt", practiceService.markSolved(user.getName(), problemId));
    }

    @DeleteMapping("/{problemId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markUnsolved(Principal user, @PathVariable String problemId) {
        practiceService.markUnsolved(user.getName(), problemId);
    }
}
