package com.jsp.playme.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jsp.playme.domain.Favorite;

public interface FavoriteRepository extends JpaRepository<Favorite, Long> {

    Optional<Favorite> findByUserIdAndTrackId(Long userId, Long trackId);

    boolean existsByUserIdAndTrackId(Long userId, Long trackId);

    @Query("select f.track.id from Favorite f where f.user.id = :userId and f.track.id in :trackIds")
    List<Long> findLikedTrackIds(@Param("userId") Long userId, @Param("trackIds") Collection<Long> trackIds);

    @Query(value = "select f from Favorite f join fetch f.track where f.user.id = :userId order by f.createdAt desc",
            countQuery = "select count(f) from Favorite f where f.user.id = :userId")
    Page<Favorite> findByUser(@Param("userId") Long userId, Pageable pageable);

    long countByUserId(Long userId);

    void deleteByUserId(Long userId);

    void deleteByTrackId(Long trackId);
}
