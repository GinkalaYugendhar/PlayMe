package com.jsp.playme.repository;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jsp.playme.domain.Track;

public interface TrackRepository extends JpaRepository<Track, Long> {

    /** Text/language/genre search. Pass an empty string for "no filter". */
    @Query(value = "select distinct t from Track t left join t.artists a left join t.album al "
            + "where (:q = '' or lower(t.title) like lower(concat('%', :q, '%')) "
            + "or lower(a.name) like lower(concat('%', :q, '%')) "
            + "or lower(al.name) like lower(concat('%', :q, '%'))) "
            + "and (:language = '' or t.language = :language) "
            + "and (:genre = '' or t.genre = :genre)",
            countQuery = "select count(distinct t) from Track t left join t.artists a left join t.album al "
                    + "where (:q = '' or lower(t.title) like lower(concat('%', :q, '%')) "
                    + "or lower(a.name) like lower(concat('%', :q, '%')) "
                    + "or lower(al.name) like lower(concat('%', :q, '%'))) "
                    + "and (:language = '' or t.language = :language) "
                    + "and (:genre = '' or t.genre = :genre)")
    Page<Track> search(@Param("q") String q, @Param("language") String language,
            @Param("genre") String genre, Pageable pageable);

    @Query(value = "select t from Track t join t.artists a where a.id = :artistId",
            countQuery = "select count(t) from Track t join t.artists a where a.id = :artistId")
    Page<Track> findByArtistId(@Param("artistId") Long artistId, Pageable pageable);

    List<Track> findByAlbumIdOrderByCreatedAtAscIdAsc(Long albumId);

    long countByAlbumId(Long albumId);

    @Query("select count(t) from Track t join t.artists a where a.id = :artistId")
    long countByArtistId(@Param("artistId") Long artistId);

    @Query("select distinct t.language from Track t order by t.language")
    List<String> findLanguages();

    @Query("select distinct t.genre from Track t where t.genre is not null and t.genre <> '' order by t.genre")
    List<String> findGenres();

    @Modifying
    @Query("update Track t set t.playCount = t.playCount + 1 where t.id = :id")
    int incrementPlays(@Param("id") Long id);

    @Modifying
    @Query("update Track t set t.likeCount = t.likeCount + 1 where t.id = :id")
    int incrementLikes(@Param("id") Long id);

    @Modifying
    @Query("update Track t set t.likeCount = t.likeCount - 1 where t.id = :id and t.likeCount > 0")
    int decrementLikes(@Param("id") Long id);

    @Query("select coalesce(sum(t.playCount), 0) from Track t")
    long totalPlays();
}
