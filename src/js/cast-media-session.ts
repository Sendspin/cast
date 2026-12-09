import { ServerStateMetadata } from "@sendspin/sendspin-js";
import type { framework } from "chromecast-caf-receiver";

const silenceUrl = new URL("../assets/silence.m4a", import.meta.url).href;

/** Shows Sendspin playback to Cast senders as a silent CAF media item that carries the track info. */
export class CastMediaSession {
  private playing = false;
  private metadata: ServerStateMetadata | null = null;
  private shownMetadataKey: string | null = null;
  private loading = false;
  private loadFailed = false;

  constructor(private readonly playerManager: framework.PlayerManager) {
    const element = document.createElement("audio");
    element.style.display = "none";
    // CAF fails every load into a media element that is not in the page.
    document.body.appendChild(element);
    playerManager.setMediaElement(element);
    // Pause, play and seek would only act on the silent item, so senders get none of them.
    playerManager.setSupportedMediaCommands(0, false);
    const messages = cast.framework.messages;
    for (const type of [
      messages.MessageType.PAUSE,
      messages.MessageType.PLAY,
      messages.MessageType.SEEK,
    ]) {
      playerManager.setMessageInterceptor(type, () => {
        const error = new messages.ErrorData(
          messages.ErrorType.INVALID_REQUEST,
        );
        error.reason = messages.ErrorReason.NOT_SUPPORTED;
        return error;
      });
    }
    // The item ends when the silent file runs out or a sender stops it, so it is loaded again with the current track.
    playerManager.addEventListener(
      cast.framework.events.EventType.MEDIA_FINISHED,
      () => this.sync(),
    );
  }

  update(isPlaying: boolean, metadata: ServerStateMetadata | null) {
    if (!isPlaying) {
      this.loadFailed = false;
    }
    this.playing = isPlaying;
    this.metadata = metadata;
    this.sync();
  }

  private sync() {
    if (this.loading) {
      return;
    }
    const idle =
      this.playerManager.getPlayerState() ===
      cast.framework.messages.PlayerState.IDLE;
    if (!this.playing) {
      if (!idle) {
        this.playerManager.stop();
      }
      return;
    }
    const key = metadataKey(this.metadata);
    if (idle) {
      if (!this.loadFailed) {
        this.load(key);
      }
      return;
    }
    const info = this.playerManager.getMediaInformation();
    if (info && key !== this.shownMetadataKey) {
      info.metadata = toCastMetadata(this.metadata);
      this.playerManager.setMediaInformation(info, true);
      this.shownMetadataKey = key;
    }
  }

  private load(key: string) {
    const messages = cast.framework.messages;
    const request = new messages.LoadRequestData();
    request.autoplay = true;
    request.media = new messages.MediaInformation();
    request.media.contentId = silenceUrl;
    request.media.contentType = "audio/mp4";
    request.media.streamType = messages.StreamType.BUFFERED;
    request.media.metadata = toCastMetadata(this.metadata);
    this.loading = true;
    this.shownMetadataKey = key;
    this.playerManager
      .load(request)
      .catch((error: unknown) => {
        console.warn("Sendspin: Loading the Cast media item failed:", error);
        this.loadFailed = this.playing;
      })
      .finally(() => {
        this.loading = false;
        this.sync();
      });
  }
}

function metadataKey(metadata: ServerStateMetadata | null): string {
  return JSON.stringify([
    metadata?.title,
    metadata?.artist,
    metadata?.album,
    metadata?.artwork_url,
  ]);
}

function toCastMetadata(
  metadata: ServerStateMetadata | null,
): framework.messages.MusicTrackMediaMetadata {
  const castMetadata = new cast.framework.messages.MusicTrackMediaMetadata();
  castMetadata.title = metadata?.title;
  castMetadata.artist = metadata?.artist;
  castMetadata.albumName = metadata?.album;
  if (metadata?.artwork_url) {
    castMetadata.images = [
      new cast.framework.messages.Image(metadata.artwork_url),
    ];
  }
  return castMetadata;
}
