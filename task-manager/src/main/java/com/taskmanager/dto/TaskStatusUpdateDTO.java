package com.taskmanager.dto;

import com.taskmanager.model.TaskStatus;
import jakarta.validation.constraints.NotNull;

public record TaskStatusUpdateDTO(
        @NotNull TaskStatus previousStatus,
        @NotNull TaskStatus status
) {
}
