package com.jsp.playme.repository;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jsp.playme.domain.Album;

public interface AlbumRepository extends JpaRepository<Album, Long> {

    Page<Album> findByNameContainingIgnoreCase(String name, Pageable pageable);

    @Query(value = "select a from Album a where :language = '' or a.language = :language",
            countQuery = "select count(a) from Album a where :language = '' or a.language = :language")
    Page<Album> findByLanguage(@Param("language") String language, Pageable pageable);

    @Query("select distinct al from Album al join al.tracks t join t.artists a "
            + "where a.id = :artistId order by al.releaseDate desc")
    List<Album> findByArtistId(@Param("artistId") Long artistId);
}
