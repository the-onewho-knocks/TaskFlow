package com.taskmanager.repository;

import com.taskmanager.model.Task;
import com.taskmanager.model.TaskStatus;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface TaskRepository extends JpaRepository<Task, Long> {

    List<Task> findByStatus(TaskStatus status);

    List<Task> findByStatus(TaskStatus status, Sort sort);

    List<Task> findByTitleContainingIgnoreCase(String keyword);

    @Modifying(clearAutomatically = true)
    @Query("""
            update Task task set task.status = :status, task.updatedAt = :updatedAt
            where task.id = :id and task.status = :previousStatus
            """)
    int updateStatus(@Param("id") Long id, @Param("previousStatus") TaskStatus previousStatus,
                     @Param("status") TaskStatus status, @Param("updatedAt") LocalDateTime updatedAt);
}
