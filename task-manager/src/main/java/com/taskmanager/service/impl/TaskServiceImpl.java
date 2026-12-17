package com.taskmanager.service.impl;

import com.taskmanager.dto.TaskRequestDTO;
import com.taskmanager.dto.TaskResponseDTO;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.model.Task;
import com.taskmanager.model.TaskStatus;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.service.TaskService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TaskServiceImpl implements TaskService {

    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt", "id");

    private final TaskRepository repository;

    @Override
    @Transactional
    public TaskResponseDTO createTask(TaskRequestDTO request) {
        Task task = Task.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .status(request.getStatus())
                .build();
        return toResponse(repository.save(task));
    }

    @Override
    public TaskResponseDTO getTaskById(Long id) {
        return toResponse(findTask(id));
    }

    @Override
    public List<TaskResponseDTO> getAllTasks() {
        return repository.findAll(NEWEST_FIRST).stream().map(this::toResponse).toList();
    }

    @Override
    public List<TaskResponseDTO> getTasksByStatus(TaskStatus status) {
        return repository.findByStatus(status, NEWEST_FIRST).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional
    public TaskResponseDTO updateTask(Long id, TaskRequestDTO request) {
        Task task = findTask(id);
        task.setTitle(request.getTitle());
        task.setDescription(request.getDescription());
        if (request.getStatus() != null) {
            task.setStatus(request.getStatus());
        }
        return toResponse(repository.saveAndFlush(task));
    }

    @Override
    @Transactional
    public TaskResponseDTO updateTaskStatus(Long id, TaskStatus previousStatus, TaskStatus status) {
        int changed = repository.updateStatus(id, previousStatus, status, LocalDateTime.now());
        Task task = findTask(id);
        if (changed == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The task moved in another session. The board has been refreshed.");
        }
        return toResponse(task);
    }

    @Override
    @Transactional
    public void deleteTask(Long id) {
        repository.delete(findTask(id));
    }

    private Task findTask(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Task " + id + " was not found"));
    }

    private TaskResponseDTO toResponse(Task task) {
        return TaskResponseDTO.builder()
                .id(task.getId())
                .title(task.getTitle())
                .description(task.getDescription())
                .status(task.getStatus())
                .createdAt(task.getCreatedAt())
                .updatedAt(task.getUpdatedAt())
                .build();
    }
}
