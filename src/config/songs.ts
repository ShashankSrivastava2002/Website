/**
 * The music player's queue.
 *
 * EASIEST: paste a YouTube / YouTube Music playlist link into `playlist`.
 * The player plays that playlist in order and loops. Add or remove songs in
 * the YouTube Music app and the site follows; there's nothing to redeploy.
 *
 * The playlist must be Public or Unlisted. Private playlists (the default
 * for new YouTube Music playlists) can't be played on other websites. Change
 * it in YouTube Music: open the playlist → Edit → Privacy → Unlisted.
 *
 * Accepted forms:
 *   "https://music.youtube.com/playlist?list=PLAYLIST_ID"
 *   "https://www.youtube.com/playlist?list=PLAYLIST_ID"
 *   "PLAYLIST_ID"
 */
export const playlist = "https://music.youtube.com/playlist?list=PLY6HOZrJXspg";

/**
 * Only used when `playlist` above is empty (""). Song links, one per line,
 * each in quotes and followed by a comma:
 *   "https://music.youtube.com/watch?v=VIDEO_ID",
 *   "https://youtu.be/VIDEO_ID",
 *   "VIDEO_ID",
 *
 * Either way, songs whose owner blocks playback on other sites are skipped,
 * and live streams (24/7 radio channels) don't work.
 * Leave both empty and the player disappears from the site.
 */
export const songs: string[] = [
  "https://music.youtube.com/watch?v=iXQUu5Dti4g",
];
