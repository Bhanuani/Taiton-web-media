import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ChevronLeft,
  Download,
  Film,
  MessageSquare,
  Pause,
  Play,
  Send,
  Share2,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  captureVideoPosterFrame,
  getSheetIdForVideo,
  type StoredCategoryVideo,
} from '../data/videoStore';
import { useMediaInteractions } from '../data/mediaInteractionsStore';
import {
  upsertDownloadedVideo,
  useDownloadedVideos,
} from '../data/downloadedVideosStore';
import { isNativeAndroid } from '../native/capacitorBridge';
import { getCategoryShowcaseTheme } from './CategoryShowcaseCarousel';
import { getCategoryBackgroundTheme } from './DynamicCategoryBackground';
import {
  buildDownloadFileName,
  checkNativeDownloadExists,
  downloadVideoToAndroidDownloads,
  resolveOfflinePlaybackSrc,
  shareVideoWithNativeChooser,
} from '../native/taitonMediaBridge';
import {
  createVelocityTracker,
  getActiveGestureAxis,
  setActiveGestureAxis,
} from '../utils/smoothScrollMotion';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { VerticalScrollCard } from './VerticalScrollCard';

export interface VideoCardOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MediaDetailModalProps {
  video: StoredCategoryVideo | null;
  playlistVideos?: StoredCategoryVideo[];
  originRect?: VideoCardOriginRect | null;
  categoryName: string;
  categoryId?: string;
  fallbackImage?: string;
  onClose: () => void;
  onPlaybackChange?: (isPlaying: boolean) => void;
  onStartPlayback?: (video: StoredCategoryVideo) => void;
  onSelectVideo?: (video: StoredCategoryVideo) => void;
}

function formatVideoDuration(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  const hrs = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
}

export function MediaDetailModal({
  video,
  playlistVideos,
  originRect = null,
  categoryName,
  categoryId,
  fallbackImage,
  onClose,
  onPlaybackChange,
  onStartPlayback,
  onSelectVideo,
}: MediaDetailModalProps) {
  const [activeVideo, setActiveVideo] = useState<StoredCategoryVideo | null>(video);
  const [posterUrl, setPosterUrl] = useState<string | undefined>(video?.thumbnailUrl);
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playerError, setPlayerError] = useState(false);
  const [offlinePlaybackSrc, setOfflinePlaybackSrc] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'completed' | 'failed'>('idle');
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [previewCard, setPreviewCard] = useState<{
    video: StoredCategoryVideo;
    dir: 1 | -1;
  } | null>(null);

  const playerRef = useRef<HTMLVideoElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  const activeStageRef = useRef<HTMLDivElement | null>(null);
  const modalDeckHostRef = useRef<HTMLDivElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const previewVideoRef = useRef<{ video: StoredCategoryVideo; dir: 1 | -1 } | null>(null);
  const closingRef = useRef(false);
  const cardAnimatingRef = useRef(false);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const swipeTimerRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const hasExpandedOpenRef = useRef(false);
  const downloadLockRef = useRef(false);
  const completedResetTimerRef = useRef<number | null>(null);
  const latestOriginRectRef = useRef<VideoCardOriginRect | null>(originRect);
  latestOriginRectRef.current = originRect;

  useEffect(() => {
    setActiveVideo(video);
  }, [video]);

  useEffect(() => {
    const scroller = activeStageRef.current;
    const host = modalDeckHostRef.current;
    if (!video || !scroller || !host) return;
    return attachVerticalScrollDeck(host, {
      scrollRoot: scroller,
      maxVelocityOffsetPx: 18,
      maxVelocityScaleDrop: 0.045,
    });
  }, [video?.id, commentsOpen]);

  const playlist = useMemo(() => {
    if (playlistVideos && playlistVideos.length > 0) return playlistVideos;
    return activeVideo ? [activeVideo] : [];
  }, [playlistVideos, activeVideo]);

  const activeIndex = useMemo(() => {
    if (!activeVideo) return 0;
    const found = playlist.findIndex((item) => item.id === activeVideo.id);
    return found >= 0 ? found : 0;
  }, [playlist, activeVideo]);

  const canSwipeCards = playlist.length > 1;
  const currentVideo = activeVideo;

  const { liked, comments, toggleLike, addComment } = useMediaInteractions(currentVideo?.id ?? null);
  const downloadedVideos = useDownloadedVideos();

  const resolvedSheetId = useMemo(() => {
    if (categoryId) return categoryId;
    return currentVideo ? getSheetIdForVideo(currentVideo) : 'glass-door-fittings';
  }, [categoryId, currentVideo]);

  const categoryTheme = useMemo(
    () => getCategoryShowcaseTheme(resolvedSheetId),
    [resolvedSheetId]
  );

  const categoryBgTheme = useMemo(
    () => getCategoryBackgroundTheme(resolvedSheetId),
    [resolvedSheetId]
  );

  const downloadedRecord = useMemo(
    () => (currentVideo ? downloadedVideos.find((d) => d.videoId === currentVideo.id) : undefined),
    [downloadedVideos, currentVideo]
  );

  const onPlaybackChangeRef = useRef(onPlaybackChange);
  onPlaybackChangeRef.current = onPlaybackChange;
  const onSelectVideoRef = useRef(onSelectVideo);
  onSelectVideoRef.current = onSelectVideo;

  // Card expansion from tapped shelf card (`shop scrolling.mp4` 00:04 -> 00:05) — only on modal open
  useLayoutEffect(() => {
    if (!video) {
      hasExpandedOpenRef.current = false;
      return;
    }
    if (hasExpandedOpenRef.current) return;
    hasExpandedOpenRef.current = true;
    closingRef.current = false;
    const stage = activeStageRef.current;
    const scrim = scrimRef.current;
    if (!stage || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const vw = window.innerWidth || 375;
    const vh = window.innerHeight || 812;
    const rect = latestOriginRectRef.current;

    let startDx = 0;
    let startDy = 44;
    let startScale = 0.84;
    if (rect && rect.width > 10 && rect.height > 10) {
      startScale = Math.max(0.42, Math.min(0.86, rect.width / vw));
      startDx = rect.left + rect.width * 0.5 - vw * 0.5;
      startDy = rect.top + rect.height * 0.5 - vh * 0.5;
    }

    if (scrim) {
      scrim.style.transition = 'none';
      scrim.style.opacity = '0';
    }
    stage.style.willChange = 'transform, opacity';
    stage.style.transition = 'none';
    stage.style.borderRadius = '24px';
    stage.style.transform = `translate3d(${startDx.toFixed(1)}px, ${startDy.toFixed(1)}px, 0) scale(${startScale.toFixed(3)})`;
    stage.style.opacity = '0.84';

    const rafId = requestAnimationFrame(() => {
      void stage.getBoundingClientRect();
      if (scrim) {
        scrim.style.transition = 'opacity 320ms ease-out';
        scrim.style.opacity = '1';
      }
      stage.style.transition =
        'transform 390ms cubic-bezier(0.16, 1, 0.3, 1), opacity 280ms ease-out, border-radius 340ms ease-out';
      stage.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      stage.style.borderRadius = '0px';
      stage.style.opacity = '1';
      openTimerRef.current = window.setTimeout(() => {
        openTimerRef.current = null;
        if (stage.isConnected) {
          stage.style.willChange = 'auto';
          stage.style.transition = '';
          stage.style.transform = '';
          stage.style.borderRadius = '';
        }
        if (scrim?.isConnected) {
          scrim.style.transition = '';
        }
      }, 410);
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }
    };
  }, [video?.id]);

  // Reset modal transient states cleanly whenever selected media changes
  useEffect(() => {
    if (completedResetTimerRef.current !== null) {
      window.clearTimeout(completedResetTimerRef.current);
      completedResetTimerRef.current = null;
    }
    downloadLockRef.current = false;
    setIsPlaying(false);
    setPlayerError(false);
    setOfflinePlaybackSrc(null);
    setCommentsOpen(false);
    setCommentDraft('');
    setDownloadState('idle');
    setDownloadProgress(0);
    setDurationSec(null);
    setPosterUrl(currentVideo?.thumbnailUrl);

    if (!currentVideo) {
      onPlaybackChangeRef.current?.(false);
      return;
    }

    onPlaybackChangeRef.current?.(true);

    let cancelled = false;

    if (!currentVideo.thumbnailUrl) {
      void captureVideoPosterFrame(currentVideo.videoSrc, currentVideo.previewTime).then((captured) => {
        if (!cancelled && captured) {
          setPosterUrl(captured);
        }
      });
    }

    return () => {
      cancelled = true;
      if (completedResetTimerRef.current !== null) {
        window.clearTimeout(completedResetTimerRef.current);
        completedResetTimerRef.current = null;
      }
    };
  }, [currentVideo]);

  // Hydrate offline playback path independently without resetting Download button state
  useEffect(() => {
    if (!currentVideo) return;
    let cancelled = false;
    if (downloadedRecord?.localDataPath) {
      void resolveOfflinePlaybackSrc(downloadedRecord.localDataPath).then((resolvedSrc) => {
        if (!cancelled && resolvedSrc) {
          setOfflinePlaybackSrc(resolvedSrc);
        }
      });
    } else {
      void checkNativeDownloadExists(currentVideo);
    }
    return () => {
      cancelled = true;
    };
  }, [currentVideo, downloadedRecord?.localDataPath]);

  const triggerAnimatedClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (playerRef.current && !playerRef.current.paused) {
      playerRef.current.pause();
    }
    setIsPlaying(false);

    const stage = activeStageRef.current;
    const scrim = scrimRef.current;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!stage || reduced || typeof window === 'undefined') {
      onPlaybackChangeRef.current?.(false);
      onClose();
      return;
    }

    const vw = window.innerWidth || 375;
    const vh = window.innerHeight || 812;
    const rect = latestOriginRectRef.current;
    let endDx = 0;
    let endDy = 44;
    let endScale = 0.84;
    if (rect && rect.width > 10 && rect.height > 10) {
      endScale = Math.max(0.42, Math.min(0.86, rect.width / vw));
      endDx = rect.left + rect.width * 0.5 - vw * 0.5;
      endDy = rect.top + rect.height * 0.5 - vh * 0.5;
    }

    if (scrim) {
      scrim.style.transition = 'opacity 260ms ease-out';
      scrim.style.opacity = '0';
    }
    stage.style.willChange = 'transform, opacity';
    stage.style.transition =
      'transform 320ms cubic-bezier(0.32, 0, 0.67, 0), opacity 250ms ease-in, border-radius 240ms ease-out';
    stage.style.borderRadius = '24px';
    stage.style.transform = `translate3d(${endDx.toFixed(1)}px, ${endDy.toFixed(1)}px, 0) scale(${endScale.toFixed(3)})`;
    stage.style.opacity = '0';

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onPlaybackChangeRef.current?.(false);
      onClose();
    }, 310);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (swipeTimerRef.current !== null) window.clearTimeout(swipeTimerRef.current);
      if (dragRafRef.current !== null) cancelAnimationFrame(dragRafRef.current);
    };
  }, []);

  // Full-screen card-to-card horizontal swipe (`shop scrolling.mp4` 00:05 -> 00:06)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !currentVideo || playlist.length <= 1) return;

    let touchId: number | null = null;
    let mouseDown = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let curDx = 0;
    let lock: 'pending' | 'horizontal' | 'vertical' = 'pending';
    const tracker = createVelocityTracker();

    const isInteractiveControl = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(target.closest('input, textarea, video[controls]'));
    };

    const paintDrag = (dx: number) => {
      const vw = window.innerWidth || 375;
      const curStage = activeStageRef.current;
      if (!curStage) return;

      let effectiveDx = dx;
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      const neighbor = playlist[activeIndex + dir] ?? null;
      if (!neighbor) {
        effectiveDx = dx * 0.25;
      }

      const progress = Math.min(1, Math.abs(effectiveDx) / vw);
      curStage.style.willChange = 'transform, opacity';
      curStage.style.transition = 'none';
      curStage.style.transform = `translate3d(${effectiveDx.toFixed(1)}px, 0, 0) scale(${(1 - progress * 0.1).toFixed(3)})`;
      curStage.style.opacity = `${(1 - progress * 0.24).toFixed(3)}`;

      if (neighbor) {
        if (previewVideoRef.current?.video.id !== neighbor.id || previewVideoRef.current?.dir !== dir) {
          const nextPreview = { video: neighbor, dir };
          previewVideoRef.current = nextPreview;
          setPreviewCard(nextPreview);
        }
        const prevStage = previewStageRef.current;
        if (prevStage) {
          const prevX = effectiveDx + dir * (vw + 18);
          prevStage.style.willChange = 'transform, opacity';
          prevStage.style.transition = 'none';
          prevStage.style.transform = `translate3d(${prevX.toFixed(1)}px, 0, 0) scale(${(0.9 + progress * 0.1).toFixed(3)})`;
          prevStage.style.opacity = `${(0.76 + progress * 0.24).toFixed(3)}`;
        }
      } else if (previewVideoRef.current) {
        previewVideoRef.current = null;
        setPreviewCard(null);
      }
    };

    const begin = (x: number, y: number, target: EventTarget | null): boolean => {
      if (cardAnimatingRef.current || closingRef.current || isInteractiveControl(target)) {
        return false;
      }
      startX = x;
      startY = y;
      lastX = x;
      curDx = 0;
      lock = 'pending';
      tracker.reset();
      return true;
    };

    const move = (x: number, y: number) => {
      const dx = x - startX;
      const dy = y - startY;
      if (lock === 'pending') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) >= Math.abs(dx) * 1.05) {
          lock = 'vertical';
          return;
        }
        if (Math.abs(dx) >= Math.abs(dy) * 1.15) {
          lock = 'horizontal';
          setActiveGestureAxis('horizontal');
        } else {
          return;
        }
      }
      if (lock !== 'horizontal') return;
      tracker.push(x - lastX);
      lastX = x;
      curDx = dx;
      if (dragRafRef.current === null) {
        dragRafRef.current = requestAnimationFrame(() => {
          dragRafRef.current = null;
          paintDrag(curDx);
        });
      }
    };

    const end = () => {
      if (getActiveGestureAxis() === 'horizontal') {
        setActiveGestureAxis(null);
      }
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
      const wasHorizontal = lock === 'horizontal';
      const releaseV = wasHorizontal ? tracker.getVelocityPxPerMs() : 0;
      lock = 'pending';
      if (!wasHorizontal) return;

      const vw = window.innerWidth || 375;
      const dir: 1 | -1 = curDx < 0 ? 1 : -1;
      const neighbor = playlist[activeIndex + dir] ?? null;
      const curStage = activeStageRef.current;
      const prevStage = previewStageRef.current;
      const shouldCommit =
        Boolean(neighbor) &&
        (Math.abs(curDx) > vw * 0.14 || (Math.abs(releaseV) > 0.26 && releaseV * curDx > 0));

      cardAnimatingRef.current = true;
      if (shouldCommit && neighbor && curStage) {
        const outX = -dir * (vw + 18);
        curStage.style.transition =
          'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 340ms ease-out';
        curStage.style.transform = `translate3d(${outX}px, 0, 0) scale(0.9)`;
        curStage.style.opacity = '0.72';
        if (prevStage) {
          prevStage.style.transition =
            'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 340ms ease-out';
          prevStage.style.transform = 'translate3d(0px, 0, 0) scale(1)';
          prevStage.style.opacity = '1';
        }
        swipeTimerRef.current = window.setTimeout(() => {
          swipeTimerRef.current = null;
          if (playerRef.current && !playerRef.current.paused) {
            playerRef.current.pause();
          }
          previewVideoRef.current = null;
          setPreviewCard(null);
          setActiveVideo(neighbor);
          onSelectVideoRef.current?.(neighbor);
          if (curStage.isConnected) {
            curStage.style.transition = 'none';
            curStage.style.transform = '';
            curStage.style.opacity = '1';
            curStage.style.willChange = 'auto';
          }
          cardAnimatingRef.current = false;
        }, 385);
      } else if (curStage) {
        curStage.style.transition =
          'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease-out';
        curStage.style.transform = 'translate3d(0px, 0, 0) scale(1)';
        curStage.style.opacity = '1';
        if (prevStage && previewVideoRef.current) {
          const restX = previewVideoRef.current.dir * (vw + 18);
          prevStage.style.transition =
            'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease-out';
          prevStage.style.transform = `translate3d(${restX}px, 0, 0) scale(0.9)`;
          prevStage.style.opacity = '0.76';
        }
        swipeTimerRef.current = window.setTimeout(() => {
          swipeTimerRef.current = null;
          previewVideoRef.current = null;
          setPreviewCard(null);
          if (curStage.isConnected) {
            curStage.style.transition = '';
            curStage.style.transform = '';
            curStage.style.willChange = 'auto';
          }
          cardAnimatingRef.current = false;
        }, 330);
      } else {
        cardAnimatingRef.current = false;
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      if (begin(t.clientX, t.clientY, e.target)) {
        touchId = t.identifier;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchId === null) return;
      const t = Array.from(e.touches).find((x) => x.identifier === touchId);
      if (!t) return;
      move(t.clientX, t.clientY);
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (touchId === null) return;
      if (!Array.from(e.changedTouches).some((x) => x.identifier === touchId)) return;
      touchId = null;
      end();
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (begin(e.clientX, e.clientY, e.target)) mouseDown = true;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!mouseDown) return;
      move(e.clientX, e.clientY);
    };
    const onMouseUp = () => {
      if (!mouseDown) return;
      mouseDown = false;
      end();
    };

    dialog.addEventListener('touchstart', onTouchStart, { passive: true });
    dialog.addEventListener('touchmove', onTouchMove, { passive: true });
    dialog.addEventListener('touchend', onTouchEnd, { passive: true });
    dialog.addEventListener('touchcancel', onTouchEnd, { passive: true });
    dialog.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      if (getActiveGestureAxis() === 'horizontal') setActiveGestureAxis(null);
      dialog.removeEventListener('touchstart', onTouchStart);
      dialog.removeEventListener('touchmove', onTouchMove);
      dialog.removeEventListener('touchend', onTouchEnd);
      dialog.removeEventListener('touchcancel', onTouchEnd);
      dialog.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [activeIndex, currentVideo, playlist]);

  // Handle hardware Android back button & Escape key cleanly
  useEffect(() => {
    if (!currentVideo) return;

    const handleBack = () => {
      if (commentsOpen) {
        setCommentsOpen(false);
        return;
      }
      triggerAnimatedClose();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleBack();
      }
    };
    const onAndroidBack = (e: Event) => {
      e.preventDefault();
      handleBack();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('taiton:android-back', onAndroidBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('taiton:android-back', onAndroidBack);
    };
  }, [currentVideo, commentsOpen, triggerAnimatedClose]);

  if (!currentVideo || typeof document === 'undefined') return null;

  const activeVideoSrc = offlinePlaybackSrc || currentVideo.videoSrc;
  const displayImage = posterUrl || fallbackImage;
  const releaseYear =
    typeof currentVideo.releaseYear === 'number'
      ? currentVideo.releaseYear
      : typeof currentVideo.createdAt === 'number'
        ? new Date(currentVideo.createdAt).getFullYear()
        : null;

  const handleCloseScreen = () => {
    triggerAnimatedClose();
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      if (playerRef.current && !playerRef.current.paused) {
        playerRef.current.pause();
      }
      setIsPlaying(false);
      return;
    }
    setPlayerError(false);
    setIsPlaying(true);
    onStartPlayback?.(currentVideo);
  };

  const handleDownload = async () => {
    if (downloadLockRef.current || downloadState === 'downloading') return;
    if (completedResetTimerRef.current !== null) {
      window.clearTimeout(completedResetTimerRef.current);
      completedResetTimerRef.current = null;
    }

    downloadLockRef.current = true;
    setDownloadState('downloading');
    setDownloadProgress(2);

    try {
      const result = await downloadVideoToAndroidDownloads(currentVideo, (pct) => {
        setDownloadProgress(pct);
      });

      if (result.bytesWritten <= 0) {
        throw new Error('Saved video verification failed');
      }

      if (result.localDataPath) {
        upsertDownloadedVideo({
          videoId: currentVideo.id,
          title: currentVideo.title,
          category: currentVideo.category,
          sheetId: resolvedSheetId,
          filename: result.fileName || buildDownloadFileName(currentVideo),
          localDataPath: result.localDataPath,
          publicDisplayPath: result.displayPath,
          downloadedAt: Date.now(),
          bytesWritten: result.bytesWritten,
        });

        const offlineUri = await resolveOfflinePlaybackSrc(result.localDataPath);
        if (offlineUri) {
          setOfflinePlaybackSrc(offlineUri);
        }
      }

      setDownloadProgress(100);
      setDownloadState('completed');
      completedResetTimerRef.current = window.setTimeout(() => {
        completedResetTimerRef.current = null;
        setDownloadState('idle');
        setDownloadProgress(0);
      }, 2200);
    } catch {
      setDownloadProgress(0);
      setDownloadState('failed');
    } finally {
      downloadLockRef.current = false;
    }
  };

  const handleShare = async () => {
    await shareVideoWithNativeChooser(
      currentVideo,
      categoryName,
      downloadedRecord?.localDataPath
    );
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    addComment(commentDraft);
    setCommentDraft('');
  };

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={currentVideo.title}
      data-category-theme={resolvedSheetId}
      data-card-swipeable={canSwipeCards ? 'true' : 'false'}
      style={{
        touchAction: canSwipeCards ? 'pan-y' : 'auto',
      }}
      className="fixed inset-0 z-[95] overflow-hidden text-white"
    >
      {/* Dimmed Scrim fading behind expanding card */}
      <div
        ref={scrimRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[#1D1D1F]/40 backdrop-blur-sm"
      />

      {/* Matching Subtle Studio Refraction Spotlight */}
      <div
        aria-hidden="true"
        style={{ background: categoryTheme.spotGlow }}
        className="pointer-events-none fixed inset-0 z-[1] opacity-70"
      />

      {/* Incoming adjacent card layer (mounted ONLY during active full-screen card swipe) */}
      {previewCard && (() => {
        const previewSheetId = categoryId || getSheetIdForVideo(previewCard.video);
        const previewBgTheme = getCategoryBackgroundTheme(previewSheetId);
        const previewShowcaseTheme = getCategoryShowcaseTheme(previewSheetId);
        return (
        <div
          ref={previewStageRef}
          aria-hidden="true"
          style={{
            backgroundColor: '#EAF3FA',
            backgroundImage: `${previewShowcaseTheme.spotGlow}, ${previewBgTheme.ambientGlow}, ${previewBgTheme.baseGradient}`,
            transform: `translate3d(${previewCard.dir * ((typeof window !== 'undefined' ? window.innerWidth : 375) + 18)}px, 0, 0) scale(0.9)`,
            opacity: 0.76,
          }}
          className="pointer-events-none fixed inset-0 z-10 flex flex-col overflow-hidden text-[#1D1D1F] shadow-2xl"
        >
          <div
            style={{ paddingTop: 'var(--cap-safe-top, 0px)' }}
            className="relative z-10 w-full shrink-0 bg-[#000000]"
          >
            <div className="relative aspect-[16/10] max-h-[42vh] w-full overflow-hidden bg-black sm:aspect-video">
              {(previewCard.video.thumbnailUrl || fallbackImage) ? (
                <img
                  src={previewCard.video.thumbnailUrl || fallbackImage}
                  alt=""
                  decoding="async"
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-black/35">
                  <Film className="h-9 w-9 text-white/75" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent"
              />
            </div>
            <div
              style={{ top: 'calc(var(--cap-safe-top, 12px) + 10px)' }}
              className="taiton-liquid-control absolute left-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full text-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </div>
          </div>
          <div className="relative z-10 mx-auto w-full max-w-2xl flex-1 px-4 pt-4 sm:px-6">
            <h2 className="break-words font-display text-[22px] font-bold leading-[1.22] tracking-tight text-[#1D1D1F] sm:text-3xl">
              {previewCard.video.title}
            </h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-[5px] border border-[#D6D6D6] bg-[#F5F5F7] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#0066CC] shadow-sm">
                {categoryName}
              </span>
            </div>
            <div className="mt-4 space-y-2.5">
              <div className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#0071E3] text-sm font-semibold text-[#FFFFFF] shadow-sm">
                <Play className="h-4 w-4 fill-current" />
                <span>Play</span>
              </div>
              <div className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] text-sm font-medium text-[#1D1D1F]">
                <Download className="h-4 w-4 text-[#0066CC]" />
                <span>Download</span>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="flex h-11 items-center justify-center gap-2 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 text-xs font-medium text-[#1D1D1F]">
                <ThumbsUp className="h-4 w-4" />
                <span>Like</span>
              </div>
              <div className="flex h-11 items-center justify-center gap-2 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 text-xs font-medium text-[#1D1D1F]">
                <MessageSquare className="h-4 w-4" />
                <span>Comments</span>
              </div>
              <div className="flex h-11 items-center justify-center gap-2 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 text-xs font-medium text-[#1D1D1F]">
                <Share2 className="h-4 w-4" />
                <span>Share</span>
              </div>
            </div>
            {previewCard.video.description && (
              <p className="mt-5 text-[13.5px] leading-relaxed text-[#707070]">
                {previewCard.video.description}
              </p>
            )}
          </div>
        </div>
        );
      })()}

      {/* Active Full-Screen Card Stage */}
      <div
        ref={activeStageRef}
        style={{
          backgroundColor: '#EAF3FA',
          backgroundImage: `${categoryTheme.spotGlow}, ${categoryBgTheme.ambientGlow}, ${categoryBgTheme.baseGradient}`,
        }}
        className="relative z-20 flex h-full w-full flex-col overflow-y-auto overflow-x-hidden text-[#1D1D1F] shadow-2xl"
      >
      {/* Hidden lightweight metadata reader to surface actual video duration */}
      {!isPlaying && !isNativeAndroid() && durationSec === null && (
        <video
          src={activeVideoSrc}
          preload="metadata"
          muted
          playsInline
          className="hidden"
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              setDurationSec(dur);
            }
          }}
        />
      )}

      {/* Top OTT Backdrop Image or Active Video Player (cleanly below status-bar safe area) */}
      <div
        style={{
          paddingTop: 'var(--cap-safe-top, 0px)',
        }}
        className="relative z-10 w-full shrink-0 bg-[#000000]"
      >
        <div className="relative aspect-[16/10] max-h-[42vh] w-full overflow-hidden bg-black sm:aspect-video">
          {isPlaying ? (
            playerError ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 font-mono text-[10px] tracking-[0.18em] text-white/80">
                <Film className="h-7 w-7 text-[#0071E3]" />
                <span>VIDEO UNAVAILABLE OFFLINE</span>
              </div>
            ) : (
              <video
                ref={playerRef}
                key={`${currentVideo.id}-${offlinePlaybackSrc ? 'offline' : 'online'}`}
                src={activeVideoSrc}
                poster={displayImage}
                autoPlay
                controls
                playsInline
                disablePictureInPicture
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) {
                    setDurationSec(dur);
                  }
                }}
                onError={() => {
                  if (offlinePlaybackSrc && offlinePlaybackSrc !== currentVideo.videoSrc) {
                    setOfflinePlaybackSrc(null);
                  } else {
                    setPlayerError(true);
                  }
                }}
                className="h-full w-full bg-black object-contain object-center"
              />
            )
          ) : displayImage ? (
            <img
              src={displayImage}
              alt={currentVideo.title}
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-black/35">
              <Film className="h-9 w-9 text-white/75" />
            </div>
          )}

          {/* Soft top shadow scrim for safe-area Back button readability */}
          {!isPlaying && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent"
            />
          )}
        </div>

        {/* Top-Left Safe-Area Back Button */}
        <button
          type="button"
          onClick={handleCloseScreen}
          aria-label="Back"
          style={{
            top: 'calc(var(--cap-safe-top, 12px) + 10px)',
          }}
          className="taiton-liquid-control absolute left-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full text-[#1D1D1F] transition-transform active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      </div>

      {/* Main Content Body (strictly positioned cleanly below video player) */}
      <div
        ref={modalDeckHostRef}
        style={{
          paddingLeft: 'max(1rem, var(--cap-safe-left, 0px))',
          paddingRight: 'max(1rem, var(--cap-safe-right, 0px))',
          paddingBottom: 'calc(28px + max(0.75rem, var(--cap-safe-bottom, 0px)))',
        }}
        className="relative z-10 mx-auto w-full max-w-2xl flex-1 pt-4 sm:px-6"
      >
        {/* Title */}
        <h1 className="break-words font-display text-[22px] font-bold leading-[1.22] tracking-tight text-[#1D1D1F] sm:text-3xl">
          {currentVideo.title}
        </h1>

        {/* Dynamic Category Badge */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-[5px] border border-[#D6D6D6] bg-[#F5F5F7] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#0066CC] shadow-sm">
            {categoryName}
          </span>
        </div>

        {/* Primary Play & Download Controls */}
        <VerticalScrollCard index={0}>
        <div className="mt-4 w-full space-y-2.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#0071E3] text-sm font-semibold text-[#FFFFFF] shadow-sm transition-transform hover:bg-[#0066CC] active:scale-[0.985]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={downloadState === 'downloading'}
            aria-label={
              downloadState === 'downloading'
                ? `Downloading video ${downloadProgress}%`
                : downloadState === 'completed'
                  ? 'Download complete'
                  : downloadState === 'failed'
                    ? 'Download failed, tap to retry'
                    : 'Download'
            }
            className="relative flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-full border border-[#D6D6D6] bg-[#F5F5F7] text-sm font-medium text-[#1D1D1F] transition-colors hover:border-[#0066CC] active:scale-[0.985] disabled:opacity-80"
          >
            {downloadState === 'downloading' ? (
              <>
                <Download className="h-4 w-4 text-[#0066CC]" />
                <span>{downloadProgress > 0 ? `Downloading ${downloadProgress}%` : 'Downloading...'}</span>
              </>
            ) : downloadState === 'completed' ? (
              <span>Done ✓</span>
            ) : downloadState === 'failed' ? (
              <>
                <AlertCircle className="h-4 w-4 text-red-600" />
                <span>Download failed · Retry</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4 text-[#0066CC]" />
                <span>Download</span>
              </>
            )}
          </button>
        </div>
        </VerticalScrollCard>

        {/* Exact Required Action Row: Like, Comments (beside Like), Share */}
        <VerticalScrollCard index={1}>
        <div className="mt-4 grid w-full grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={toggleLike}
            aria-pressed={liked}
            className={`flex h-11 items-center justify-center gap-2 rounded-2xl border px-3 text-xs font-medium transition-colors active:scale-[0.97] ${
              liked
                ? 'border-[#0066CC] bg-[#0066CC] text-white shadow-sm'
                : 'border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] hover:border-[#0066CC]'
            }`}
          >
            <ThumbsUp className={`h-4 w-4 ${liked ? 'fill-current text-[#FFFFFF]' : ''}`} />
            <span>{liked ? 'Liked' : 'Like'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((prev) => !prev)}
            aria-expanded={commentsOpen}
            className={`flex h-11 items-center justify-center gap-2 rounded-2xl border px-3 text-xs font-medium transition-colors active:scale-[0.97] ${
              commentsOpen
                ? 'border-[#0066CC] bg-[#0066CC] text-white shadow-sm'
                : 'border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] hover:border-[#0066CC]'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>Comments{comments.length > 0 ? ` (${comments.length})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="flex h-11 items-center justify-center gap-2 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 text-xs font-medium text-[#1D1D1F] transition-colors hover:border-[#0066CC] active:scale-[0.97]"
          >
            <Share2 className="h-4 w-4" />
            <span>Share</span>
          </button>
        </div>
        </VerticalScrollCard>

        {/* Comments Panel (Local on-device notes, no fake remote claims) */}
        {commentsOpen && (
          <VerticalScrollCard index={2}>
          <div className="taiton-crystal-surface mt-4 w-full p-3.5">
            <div className="flex items-center justify-between border-b border-[#D6D6D6] pb-2">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1D1D1F]">
                  Comments ({comments.length})
                </div>
                <div className="mt-0.5 text-[11px] text-[#707070]">
                  Saved locally on this device
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                aria-label="Close comments"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <form onSubmit={handleSubmitComment} className="mt-3 flex items-center gap-2">
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Add a comment or specification note..."
                className="min-w-0 flex-1 rounded-xl border border-[#D6D6D6] bg-[#FAFAFC] px-3 py-2 text-xs text-[#1D1D1F] placeholder-[#86868B] focus:border-[#0066CC] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentDraft.trim()}
                aria-label="Post comment"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0066CC] text-[#FFFFFF] transition-opacity disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>

            {comments.length > 0 ? (
              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto">
                {comments.map((cmt) => (
                  <div
                    key={cmt.id}
                    className="rounded-xl border border-[#D6D6D6] bg-[#FAFAFC] px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-[#0066CC]">
                        {cmt.author}
                      </span>
                      <span className="font-mono text-[9px] text-[#707070]">
                        {new Date(cmt.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#1D1D1F]">{cmt.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-center text-xs text-[#707070]">No comments yet</p>
            )}
          </div>
          </VerticalScrollCard>
        )}

        {/* Description */}
        {currentVideo.description && (
          <p className="mt-5 text-[13.5px] leading-relaxed text-[#707070]">
            {currentVideo.description}
          </p>
        )}

        {/* Release Year & Duration (Rendered ONLY when actual data exists) */}
        {(releaseYear !== null || (durationSec !== null && durationSec > 0)) && (
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#D6D6D6] pt-4">
            {releaseYear !== null && (
              <div>
                <div className="text-xs text-[#707070]">Release</div>
                <div className="mt-0.5 text-sm font-medium text-[#1D1D1F]">{releaseYear}</div>
              </div>
            )}
            {durationSec !== null && durationSec > 0 && (
              <div>
                <div className="text-xs text-[#707070]">Duration</div>
                <div className="mt-0.5 text-sm font-medium text-[#1D1D1F]">
                  {formatVideoDuration(durationSec)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </div>,
    document.body
  );
}
