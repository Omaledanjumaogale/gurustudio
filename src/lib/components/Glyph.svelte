<script lang="ts">
  import {
    Aperture, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, AudioWaveform,
    BadgeCheck, Bell, Boxes, Calendar, Captions, Check, ChevronDown, ChevronRight, CircleCheck,
    CircleQuestionMark, CirclePlay, Clapperboard, Clock, Cloud, CloudOff, Command, Copy, CreditCard,
    Crosshair, Download, Ellipsis, EllipsisVertical, ExternalLink, Eye, EyeOff, FileArchive, FileImage,
    Film, FolderDown, FolderKanban, FolderOpen, GalleryVerticalEnd, Gauge, Globe, Grid2x2, HardDrive,
    Heart, House, Image, Images, Info, KeyRound, Layers, LayoutDashboard, LayoutGrid, LayoutTemplate,
    Link2, ListChecks, ListVideo, LoaderCircle, Lock, LogOut, Maximize2, Menu, MessageSquare, MicVocal,
    MonitorPlay, Music2, Orbit, Palette, PanelLeftClose, PanelRightClose, Pause, Play, Plug, Plus, Podcast,
    RefreshCw, Rocket, Scan, ScanFace, ScanLine, Scissors, Search, Send, Settings, Share2, ShieldCheck,
    Sliders, SlidersHorizontal, Smartphone, Sparkles, Spline, Square, Star, Timer, Trash2,
    TrendingUp, TriangleAlert, Upload, User, Users, UsersRound, Volume2, VolumeX, Wand, WandSparkles,
    Waves, Workflow, X, Zap, Megaphone, Gift, Sun, Moon
  } from 'lucide-svelte';
  type IconComponent = typeof Sparkles;

  const map: Record<string, IconComponent> = {
    dashboard: LayoutDashboard, projects: FolderKanban, gallery: Images, queue: ListVideo, models: Boxes,
    mcp: Plug, billing: CreditCard, settings: Settings, admin: ShieldCheck, cinema: Clapperboard,
    shorts: Smartphone, image: Image, art: Palette, marketing: Megaphone, 'vibe-motion': Waves,
    lipsync: MicVocal, 'body-swap': UsersRound, clipping: Scissors, podcast: Podcast, music: Music2,
    voice: AudioLines, avatars: Users, workflows: Workflow, hyperframes: MonitorPlay, montage: Layers, search: Search, command: Command, bell: Bell,
    plus: Plus, arrowUpRight: ArrowUpRight, sparkles: Sparkles, play: Play, pause: Pause, download: Download,
    heart: Heart, more: Ellipsis, close: X, chevronRight: ChevronRight, chevronDown: ChevronDown,
    check: Check, loader: LoaderCircle, copy: Copy, share: Share2, trash: Trash2, refresh: RefreshCw,
    clock: Clock, zap: Zap, lock: Lock, cloud: Cloud, cloudOff: CloudOff, menu: Menu, home: House,
    sliders: SlidersHorizontal, wand: WandSparkles, send: Send, upload: Upload, archive: FileArchive,
    folderDown: FolderDown, captions: Captions, volume: Volume2, volumeOff: VolumeX, square: Square,
    arrowLeft: ArrowLeft, arrowRight: ArrowRight, maximize: Maximize2, help: CircleQuestionMark,
    logout: LogOut, user: User, globe: Globe, film: Film, layers: Layers, star: Star, link: Link2,
    external: ExternalLink, verified: BadgeCheck, trending: TrendingUp, calendar: Calendar,
    checkCircle: CircleCheck, warning: TriangleAlert, info: Info, aperture: Aperture, scanFace: ScanFace,
    timer: Timer, gauge: Gauge, drive: HardDrive, key: KeyRound, eye: Eye, eyeOff: EyeOff, rocket: Rocket,
    circlePlay: CirclePlay, grid: LayoutGrid, scan: Scan, focus: Crosshair, filmStrip: MonitorPlay,
    scene: LayoutTemplate, sliders2: Sliders, audioWave: AudioWaveform, folderOpen: FolderOpen,
    listChecks: ListChecks, message: MessageSquare, panelClose: PanelLeftClose, panelOpen: PanelRightClose,
    ellipsis: EllipsisVertical, arrowDown: ArrowDownToLine, fileImage: FileImage, orbit: Orbit,
    sparkle: Sparkles, gift: Gift, gallery2: GalleryVerticalEnd, grid2: Grid2x2, spline: Spline, scanLine: ScanLine,
    sun: Sun, moon: Moon
  };

  let { name = 'sparkles', size = 18, strokeWidth = 1.8, class: className = '' }: {
    name?: string;
    size?: number;
    strokeWidth?: number;
    class?: string;
  } = $props();

  const Icon = $derived(map[name] ?? Sparkles);
</script>

<Icon size={size} {strokeWidth} class={className} />
