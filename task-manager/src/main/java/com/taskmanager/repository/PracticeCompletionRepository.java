package com.taskmanager.repository;

import com.taskmanager.model.PracticeCompletion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface PracticeCompletionRepository extends JpaRepository<PracticeCompletion, Long> {

    List<PracticeCompletion> findByUserId(Long userId);

    Optional<PracticeCompletion> findByUserIdAndProblemId(Long userId, String problemId);

    @Modifying
    @Query(value = """
            insert into practice_completions (user_id, problem_id, completed_at)
            values (:userId, :problemId, :completedAt)
            on conflict (user_id, problem_id) do update
                set completed_at = practice_completions.completed_at
            """, nativeQuery = true)
    void insertCompletion(@Param("userId") Long userId, @Param("problemId") String problemId,
                          @Param("completedAt") Instant completedAt);

    @Modifying
    @Query("delete from PracticeCompletion completion where completion.user.id = :userId and completion.problemId = :problemId")
    void removeCompletion(@Param("userId") Long userId, @Param("problemId") String problemId);
}
