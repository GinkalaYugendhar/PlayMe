package com.jsp.playme.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jsp.playme.domain.ArtistFollow;

public interface ArtistFollowRepository extends JpaRepository<ArtistFollow, Long> {

    Optional<ArtistFollow> findByUserIdAndArtistId(Long userId, Long artistId);

    boolean existsByUserIdAndArtistId(Long userId, Long artistId);

    long countByArtistId(Long artistId);

    @Query("select f from ArtistFollow f join fetch f.artist where f.user.id = :userId order by f.createdAt desc")
    List<ArtistFollow> findByUser(@Param("userId") Long userId);

    @Query("select f.artist.id from ArtistFollow f where f.user.id = :userId and f.artist.id in :artistIds")
    List<Long> findFollowedArtistIds(@Param("userId") Long userId, @Param("artistIds") Collection<Long> artistIds);

    void deleteByUserId(Long userId);

    void deleteByArtistId(Long artistId);
}
