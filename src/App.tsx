import { useState, useEffect, useRef } from 'react';
import { 
  Play, Pause, SkipForward, SkipBack, Search, Filter, 
  Plus, Trash2, Volume2, VolumeX, Maximize, Minimize, 
  Music, Mic, ListMusic, X, Send, Heart,
  Shuffle, Sparkles
} from 'lucide-react';
import { songs, genres, moods, languages, type Song } from './data/songs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

// Types
interface QueueItem extends Song {
  queueId: string;
}

interface SongRequest {
  id: string;
  title: string;
  artist: string;
  timestamp: number;
}

interface Score {
  value: number;
  message: string;
  emoji: string;
}

// Utility functions
const generateScore = (): Score => {
  const value = Math.floor(Math.random() * 31) + 70; // 70-100
  let message = '';
  let emoji = '';
  
  if (value >= 95) {
    message = 'Superstar!';
    emoji = '🌟';
  } else if (value >= 85) {
    message = 'Amazing!';
    emoji = '✨';
  } else if (value >= 75) {
    message = 'Good job!';
    emoji = '👏';
  } else {
    message = 'Keep practicing!';
    emoji = '💪';
  }
  
  return { value, message, emoji };
};

const generateId = () => Math.random().toString(36).substring(2, 9);

// YouTube Player Component
const YouTubePlayer = ({ 
  videoId, 
  isPlaying, 
  onReady
}: { 
  videoId: string; 
  isPlaying: boolean; 
  onReady: () => void;
}) => {
  return (
    <div className="relative w-full aspect-video rounded-2xl overflow-hidden neon-box">
      <iframe
        src={`https://www.youtube.com/embed/${videoId}?autoplay=${isPlaying ? 1 : 0}&enablejsapi=1&rel=0&modestbranding=1`}
        title="YouTube Karaoke Player"
        className="w-full h-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        onLoad={onReady}
      />
    </div>
  );
};

// Score Display Component
const ScoreDisplay = ({ score, onClose }: { score: Score; onClose: () => void }) => {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 animate-bounce-in">
      <div className="glass rounded-3xl p-8 text-center max-w-md mx-4 neon-box">
        <div className="text-6xl mb-4">{score.emoji}</div>
        <h2 className="text-4xl font-bold mb-2 neon-text">{score.value}%</h2>
        <p className="text-2xl text-white mb-6">{score.message}</p>
        <div className="w-full progress-neon mb-6">
          <div 
            className="progress-neon-fill transition-all duration-1000"
            style={{ width: `${score.value}%` }}
          />
        </div>
        <Button 
          onClick={onClose}
          className="btn-neon text-white px-8 py-3 text-lg"
        >
          Continue
        </Button>
      </div>
    </div>
  );
};

// Microphone Visualizer Component
const MicVisualizer = ({ isActive }: { isActive: boolean }) => {
  if (!isActive) return null;
  
  return (
    <div className="relative flex items-center justify-center w-16 h-16">
      <div className="mic-wave" style={{ animationDelay: '0s' }} />
      <div className="mic-wave" style={{ animationDelay: '0.5s' }} />
      <div className="mic-wave" style={{ animationDelay: '1s' }} />
      <Mic className="w-8 h-8 text-pink-400 relative z-10" />
    </div>
  );
};

// Main App Component
function App() {
  // State
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [selectedMood, setSelectedMood] = useState('All');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [showScore, setShowScore] = useState(false);
  const [currentScore, setCurrentScore] = useState<Score | null>(null);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestTitle, setRequestTitle] = useState('');
  const [requestArtist, setRequestArtist] = useState('');
  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [isShuffled, setIsShuffled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  const playerContainerRef = useRef<HTMLDivElement>(null);

  // Load data from localStorage on mount
  useEffect(() => {
    const savedQueue = localStorage.getItem('karaoke_queue');
    const savedRequests = localStorage.getItem('karaoke_requests');
    
    if (savedQueue) {
      try {
        setQueue(JSON.parse(savedQueue));
      } catch (e) {
        console.error('Failed to parse queue:', e);
      }
    }
    
    if (savedRequests) {
      try {
        setRequests(JSON.parse(savedRequests));
      } catch (e) {
        console.error('Failed to parse requests:', e);
      }
    }
  }, []);

  // Save queue to localStorage
  useEffect(() => {
    localStorage.setItem('karaoke_queue', JSON.stringify(queue));
  }, [queue]);

  // Save requests to localStorage
  useEffect(() => {
    localStorage.setItem('karaoke_requests', JSON.stringify(requests));
  }, [requests]);

  // Filter songs
  const filteredSongs = songs.filter(song => {
    const matchesSearch = 
      song.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      song.artist.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGenre = selectedGenre === 'All' || song.genre === selectedGenre;
    const matchesMood = selectedMood === 'All' || song.mood === selectedMood;
    const matchesLanguage = selectedLanguage === 'All' || song.language === selectedLanguage;
    
    return matchesSearch && matchesGenre && matchesMood && matchesLanguage;
  });

  // Play a song
  const playSong = (song: Song) => {
    setCurrentSong(song);
    setIsPlaying(true);
    setProgress(0);
    toast.info(`Now playing: ${song.title} - ${song.artist}`);
  };

  // Add to queue
  const addToQueue = (song: Song) => {
    const queueItem: QueueItem = { ...song, queueId: generateId() };
    setQueue(prev => [...prev, queueItem]);
    toast.success(`Added to queue: ${song.title}`);
  };

  // Remove from queue
  const removeFromQueue = (queueId: string) => {
    setQueue(prev => prev.filter(item => item.queueId !== queueId));
  };

  // Play next song
  const playNext = () => {
    if (queue.length > 0) {
      const nextSong = queue[0];
      setQueue(prev => prev.slice(1));
      playSong(nextSong);
    } else if (isShuffled) {
      const randomSong = songs[Math.floor(Math.random() * songs.length)];
      playSong(randomSong);
    } else {
      toast.info('Queue is empty!');
    }
  };

  // Play previous song (random for now)
  const playPrevious = () => {
    const randomSong = songs[Math.floor(Math.random() * songs.length)];
    playSong(randomSong);
  };

  // Toggle shuffle
  const toggleShuffle = () => {
    setIsShuffled(!isShuffled);
    toast.info(isShuffled ? 'Shuffle OFF' : 'Shuffle ON');
  };

  // Finish song and show score
  const finishSong = () => {
    const score = generateScore();
    setCurrentScore(score);
    setShowScore(true);
    setIsPlaying(false);
  };

  // Submit song request
  const submitRequest = () => {
    if (!requestTitle.trim() || !requestArtist.trim()) {
      toast.error('Please fill in both fields');
      return;
    }
    
    const newRequest: SongRequest = {
      id: generateId(),
      title: requestTitle.trim(),
      artist: requestArtist.trim(),
      timestamp: Date.now()
    };
    
    setRequests(prev => [...prev, newRequest]);
    setRequestTitle('');
    setRequestArtist('');
    setShowRequestForm(false);
    toast.success('Song request submitted!');
  };

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      playerContainerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Clear all filters
  const clearFilters = () => {
    setSearchQuery('');
    setSelectedGenre('All');
    setSelectedMood('All');
    setSelectedLanguage('All');
  };

  // Simulate progress
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isPlaying) {
      interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 100) {
            finishSong();
            return 0;
          }
          return prev + 0.5;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-purple-950 to-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-40 glass border-b border-pink-500/20">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-12 h-12 rounded-full gradient-rainbow flex items-center justify-center animate-pulse-glow">
                  <Mic className="w-6 h-6 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold neon-text">Karaoke Party</h1>
                <p className="text-xs text-pink-300">Sing Your Heart Out</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="relative text-pink-400 hover:text-pink-300 hover:bg-pink-500/20"
              >
                <ListMusic className="w-5 h-5" />
                {queue.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-pink-500 rounded-full text-xs flex items-center justify-center text-white">
                    {queue.length}
                  </span>
                )}
              </Button>
              
              <Dialog open={showRequestForm} onOpenChange={setShowRequestForm}>
                <DialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/20"
                  >
                    <Send className="w-5 h-5" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="glass border-pink-500/30">
                  <DialogHeader>
                    <DialogTitle className="text-2xl font-bold neon-text">Request a Song</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 mt-4">
                    <div>
                      <label className="text-sm text-pink-300 mb-1 block">Song Title</label>
                      <Input
                        value={requestTitle}
                        onChange={(e) => setRequestTitle(e.target.value)}
                        placeholder="Enter song title..."
                        className="input-neon"
                      />
                    </div>
                    <div>
                      <label className="text-sm text-pink-300 mb-1 block">Artist</label>
                      <Input
                        value={requestArtist}
                        onChange={(e) => setRequestArtist(e.target.value)}
                        placeholder="Enter artist name..."
                        className="input-neon"
                      />
                    </div>
                    <Button 
                      onClick={submitRequest}
                      className="w-full btn-neon text-white"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Submit Request
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Player */}
          <div className="lg:col-span-2 space-y-6">
            {/* Player Section */}
            <div ref={playerContainerRef} className="space-y-4">
              {currentSong ? (
                <>
                  <YouTubePlayer
                    videoId={currentSong.youtubeId}
                    isPlaying={isPlaying}
                    onReady={() => {}}
                  />
                  
                  {/* Song Info */}
                  <div className="glass rounded-2xl p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-xl font-bold text-white">{currentSong.title}</h2>
                        <p className="text-pink-300">{currentSong.artist}</p>
                      </div>
                      <div className="flex gap-2">
                        <Badge className="bg-purple-500/30 text-purple-200 border-purple-500/50">
                          {currentSong.genre}
                        </Badge>
                        <Badge className="bg-pink-500/30 text-pink-200 border-pink-500/50">
                          {currentSong.language}
                        </Badge>
                      </div>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="mb-4">
                      <div className="progress-neon h-2">
                        <div 
                          className="progress-neon-fill"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                    
                    {/* Controls */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={toggleShuffle}
                          className={isShuffled ? 'text-pink-400' : 'text-gray-400'}
                        >
                          <Shuffle className="w-5 h-5" />
                        </Button>
                        
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={playPrevious}
                          className="text-white hover:text-pink-400"
                        >
                          <SkipBack className="w-6 h-6" />
                        </Button>
                        
                        <Button
                          onClick={() => setIsPlaying(!isPlaying)}
                          className="w-14 h-14 rounded-full btn-neon flex items-center justify-center"
                        >
                          {isPlaying ? (
                            <Pause className="w-6 h-6 text-white" />
                          ) : (
                            <Play className="w-6 h-6 text-white ml-1" />
                          )}
                        </Button>
                        
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={playNext}
                          className="text-white hover:text-pink-400"
                        >
                          <SkipForward className="w-6 h-6" />
                        </Button>
                        
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={finishSong}
                          className="text-yellow-400 hover:text-yellow-300"
                        >
                          <Sparkles className="w-5 h-5" />
                        </Button>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        {/* Volume Control */}
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setIsMuted(!isMuted)}
                            className="text-white"
                          >
                            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                          </Button>
                          <Slider
                            value={[isMuted ? 0 : volume]}
                            onValueChange={([v]) => setVolume(v)}
                            max={100}
                            step={1}
                            className="w-24"
                          />
                        </div>
                        
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={toggleFullscreen}
                          className="text-white"
                        >
                          {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="aspect-video rounded-2xl glass flex flex-col items-center justify-center neon-box">
                  <div className="w-24 h-24 rounded-full gradient-rainbow flex items-center justify-center mb-4 animate-pulse-glow">
                    <Music className="w-12 h-12 text-white" />
                  </div>
                  <h2 className="text-2xl font-bold text-white mb-2">Ready to Sing?</h2>
                  <p className="text-pink-300">Select a song from the library to start</p>
                </div>
              )}
            </div>

            {/* Search and Filters */}
            <div className="glass rounded-2xl p-4">
              <div className="flex flex-col gap-4">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-pink-400" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search songs or artists..."
                      className="pl-10 input-neon"
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => setShowFilters(!showFilters)}
                    className="border-pink-500/50 text-pink-400 hover:bg-pink-500/20"
                  >
                    <Filter className="w-5 h-5" />
                  </Button>
                  {(searchQuery || selectedGenre !== 'All' || selectedMood !== 'All' || selectedLanguage !== 'All') && (
                    <Button
                      variant="ghost"
                      onClick={clearFilters}
                      className="text-gray-400 hover:text-white"
                    >
                      <X className="w-5 h-5" />
                    </Button>
                  )}
                </div>
                
                {showFilters && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-slide-up">
                    <Select value={selectedGenre} onValueChange={setSelectedGenre}>
                      <SelectTrigger className="input-neon">
                        <SelectValue placeholder="Genre" />
                      </SelectTrigger>
                      <SelectContent className="glass border-pink-500/30">
                        {genres.map(g => (
                          <SelectItem key={g} value={g}>{g}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    <Select value={selectedMood} onValueChange={setSelectedMood}>
                      <SelectTrigger className="input-neon">
                        <SelectValue placeholder="Mood" />
                      </SelectTrigger>
                      <SelectContent className="glass border-pink-500/30">
                        {moods.map(m => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                      <SelectTrigger className="input-neon">
                        <SelectValue placeholder="Language" />
                      </SelectTrigger>
                      <SelectContent className="glass border-pink-500/30">
                        {languages.map(l => (
                          <SelectItem key={l} value={l}>{l}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>

            {/* Song Library */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Music className="w-5 h-5 text-pink-400" />
                  Song Library
                  <span className="text-sm font-normal text-pink-300">({filteredSongs.length} songs)</span>
                </h3>
              </div>
              
              <ScrollArea className="h-[400px] rounded-2xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pr-4">
                  {filteredSongs.map((song) => (
                    <div
                      key={song.id}
                      className="card-neon flex items-center gap-3 p-3 group"
                    >
                      <div className="w-12 h-12 rounded-xl gradient-purple flex items-center justify-center flex-shrink-0">
                        <Music className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-white truncate">{song.title}</h4>
                        <p className="text-sm text-pink-300 truncate">{song.artist}</p>
                        <div className="flex gap-1 mt-1">
                          <span className="text-xs text-cyan-300">{song.genre}</span>
                          <span className="text-xs text-gray-500">•</span>
                          <span className="text-xs text-cyan-300">{song.language}</span>
                        </div>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => playSong(song)}
                          className="text-pink-400 hover:text-pink-300 hover:bg-pink-500/20"
                        >
                          <Play className="w-4 h-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => addToQueue(song)}
                          className="text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/20"
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </div>

          {/* Right Column - Queue & Requests */}
          <div className="space-y-6">
            {/* Now Playing / Mic Visualizer */}
            {currentSong && isPlaying && (
              <div className="glass rounded-2xl p-6 text-center neon-box-blue">
                <MicVisualizer isActive={isPlaying} />
                <p className="text-cyan-300 mt-4 animate-pulse">Singing in progress...</p>
              </div>
            )}

            {/* Queue */}
            <div className="glass rounded-2xl p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ListMusic className="w-5 h-5 text-cyan-400" />
                  Up Next
                </h3>
                {queue.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setQueue([])}
                    className="text-red-400 hover:text-red-300 hover:bg-red-500/20"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
              
              <ScrollArea className="h-[250px]">
                {queue.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <ListMusic className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>Queue is empty</p>
                    <p className="text-sm">Add songs to queue</p>
                  </div>
                ) : (
                  <div className="space-y-2 pr-4">
                    {queue.map((item, index) => (
                      <div
                        key={item.queueId}
                        className="flex items-center gap-3 p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
                      >
                        <span className="w-6 h-6 rounded-full bg-cyan-500/30 text-cyan-300 text-xs flex items-center justify-center flex-shrink-0">
                          {index + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white truncate">{item.title}</p>
                          <p className="text-xs text-gray-400 truncate">{item.artist}</p>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => removeFromQueue(item.queueId)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/20 h-8 w-8"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Song Requests */}
            <div className="glass rounded-2xl p-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-4">
                <Heart className="w-5 h-5 text-pink-400" />
                Requested Songs
              </h3>
              
              <ScrollArea className="h-[200px]">
                {requests.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <Heart className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No requests yet</p>
                  </div>
                ) : (
                  <div className="space-y-2 pr-4">
                    {requests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3 rounded-xl bg-white/5"
                      >
                        <p className="text-sm font-medium text-white">{req.title}</p>
                        <p className="text-xs text-pink-300">{req.artist}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(req.timestamp).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="glass rounded-xl p-4 text-center">
                <p className="text-2xl font-bold neon-text-blue">{songs.length}</p>
                <p className="text-xs text-cyan-300">Total Songs</p>
              </div>
              <div className="glass rounded-xl p-4 text-center">
                <p className="text-2xl font-bold neon-text-pink">{queue.length}</p>
                <p className="text-xs text-pink-300">In Queue</p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Score Modal */}
      {showScore && currentScore && (
        <ScoreDisplay 
          score={currentScore} 
          onClose={() => {
            setShowScore(false);
            playNext();
          }} 
        />
      )}
    </div>
  );
}

export default App;
