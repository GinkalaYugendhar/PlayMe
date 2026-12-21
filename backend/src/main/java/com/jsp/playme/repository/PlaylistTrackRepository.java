package com.jsp.playme.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.jsp.playme.domain.PlaylistTrack;

public interface PlaylistTrackRepository extends JpaRepository<PlaylistTrack, Long> {

    void deleteByTrackId(Long trackId);
}
