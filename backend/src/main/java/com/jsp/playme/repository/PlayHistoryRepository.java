package com.jsp.playme.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jsp.playme.domain.PlayHistory;

public interface PlayHistoryRepository extends JpaRepository<PlayHistory, Long> {

    Optional<PlayHistory> findByUserIdAndTrackId(Long userId, Long trackId);

    @Query("select h from PlayHistory h join fetch h.track where h.user.id = :userId order by h.lastPlayedAt desc")
    List<PlayHistory> findRecent(@Param("userId") Long userId, Pageable pageable);

    void deleteByUserId(Long userId);

    void deleteByTrackId(Long trackId);
}
