package com.taskmanager.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.model.PracticeCompletion;
import com.taskmanager.model.User;
import com.taskmanager.repository.PracticeCompletionRepository;
import com.taskmanager.repository.UserRepository;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.time.Instant;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class PracticeService {

    private final PracticeCompletionRepository completions;
    private final UserRepository users;
    private final Set<String> problemIds = new HashSet<>();

    public PracticeService(PracticeCompletionRepository completions, UserRepository users, ObjectMapper mapper)
            throws IOException {
        this.completions = completions;
        this.users = users;
        try (var catalog = new ClassPathResource("static/assets/practice-catalog.json").getInputStream()) {
            for (JsonNode problem : mapper.readTree(catalog)) {
                String id = problem.path("id").asText();
                if (id.isBlank() || !problemIds.add(id)) {
                    throw new IllegalStateException("Invalid or duplicate practice problem identifier");
                }
            }
        }
    }

    public Map<String, Instant> getProgress(String username) {
        return completions.findByUserId(userId(username)).stream()
                .collect(Collectors.toMap(PracticeCompletion::getProblemId, PracticeCompletion::getCompletedAt));
    }

    @Transactional
    public Instant markSolved(String username, String problemId) {
        requireProblem(problemId);
        Long userId = userId(username);
        completions.insertCompletion(userId, problemId, Instant.now());
        return completions.findByUserIdAndProblemId(userId, problemId)
                .map(PracticeCompletion::getCompletedAt)
                .orElseThrow(() -> new IllegalStateException("Practice completion could not be recorded"));
    }

    @Transactional
    public void markUnsolved(String username, String problemId) {
        requireProblem(problemId);
        completions.removeCompletion(userId(username), problemId);
    }

    private Long userId(String username) {
        return users.findByUsername(username).map(User::getId)
                .orElseThrow(() -> new ResourceNotFoundException("Account was not found"));
    }

    private void requireProblem(String problemId) {
        if (!problemIds.contains(problemId)) {
            throw new ResourceNotFoundException("Practice problem was not found");
        }
    }
}
