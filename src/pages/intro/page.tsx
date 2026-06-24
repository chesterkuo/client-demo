import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Typography, Space, Segmented } from 'antd';
import { PlayCircleOutlined, ForwardOutlined, GlobalOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

// Detect user's preferred locale
// Priority: 1. App locale (localStorage) 2. Browser language
const getUserLocale = (): string => {
  // First check app's stored locale preference
  const appLocale = localStorage.getItem('locale');
  if (appLocale) {
    return appLocale.toLowerCase();
  }
  // Fall back to browser language
  const lang = navigator.language || (navigator as any).userLanguage || 'en';
  return lang.toLowerCase();
};

// Check if locale is Chinese (zh-TW, zh-CN, zh, etc.)
const isChineseLocale = (locale: string): boolean => {
  return locale.startsWith('zh');
};

type VideoLanguage = 'en' | 'zh';

export default function IntroPage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showPlayButton, setShowPlayButton] = useState(true);

  // Determine initial language based on locale
  const initialLocale = getUserLocale();
  const [videoLang, setVideoLang] = useState<VideoLanguage>(
    isChineseLocale(initialLocale) ? 'zh' : 'en'
  );

  // Video source based on selected language
  const videoSrc = videoLang === 'zh'
    ? '/videos/insightvex-demo-annotated-Chinese.mp4'
    : '/videos/insightvex-demo-annotated-English.mp4';

  const isChinese = videoLang === 'zh';

  useEffect(() => {
    // Check if user is already logged in
    const token = localStorage.getItem('token');
    if (token) {
      // Validate token
      try {
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          const currentTime = Math.floor(Date.now() / 1000);
          if (!payload.exp || payload.exp >= currentTime) {
            // Token is valid, redirect to dashboard
            navigate('/dashboard', { replace: true });
            return;
          }
        }
      } catch {
        // Token invalid, continue to show intro
      }
    }

    // Check if user has already seen intro
    const hasSeenIntro = localStorage.getItem('hasSeenIntro');
    if (hasSeenIntro === 'true') {
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  // Handle language change
  const handleLanguageChange = (value: string | number) => {
    const newLang = value as VideoLanguage;
    setVideoLang(newLang);

    // Save locale preference to localStorage
    const newLocale = newLang === 'zh' ? 'zh-TW' : 'en';
    localStorage.setItem('locale', newLocale);

    // Reset video state
    setShowPlayButton(true);
    setIsPlaying(false);

    // Reset video to beginning
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  const handleSkip = () => {
    localStorage.setItem('hasSeenIntro', 'true');
    navigate('/login', { replace: true });
  };

  const handleVideoEnd = () => {
    localStorage.setItem('hasSeenIntro', 'true');
    navigate('/login', { replace: true });
  };

  const handlePlay = () => {
    if (videoRef.current) {
      videoRef.current.play();
      setIsPlaying(true);
      setShowPlayButton(false);
    }
  };

  const handleVideoPause = () => {
    setIsPlaying(false);
  };

  const handleVideoPlay = () => {
    setIsPlaying(true);
    setShowPlayButton(false);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        position: 'relative',
      }}
    >
      {/* Language Toggle - Top Left */}
      <div
        style={{
          position: 'absolute',
          top: 20,
          left: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <GlobalOutlined style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: 18 }} />
        <Segmented
          value={videoLang}
          onChange={handleLanguageChange}
          options={[
            { label: 'English', value: 'en' },
            { label: '中文', value: 'zh' },
          ]}
          style={{
            background: 'rgba(255, 255, 255, 0.1)',
            backdropFilter: 'blur(10px)',
          }}
        />
      </div>

      {/* Skip Button - Top Right */}
      <Button
        type="text"
        icon={<ForwardOutlined />}
        onClick={handleSkip}
        style={{
          position: 'absolute',
          top: 20,
          right: 20,
          color: 'rgba(255, 255, 255, 0.8)',
          fontSize: 16,
          height: 'auto',
          padding: '8px 16px',
          border: '1px solid rgba(255, 255, 255, 0.3)',
          borderRadius: 20,
          background: 'rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(10px)',
        }}
      >
        {isChinese ? '跳過' : 'Skip'}
      </Button>

      {/* Logo and Title */}
      <Space direction="vertical" align="center" style={{ marginBottom: 30 }}>
        <Title
          level={1}
          style={{
            color: '#fff',
            margin: 0,
            fontSize: 36,
            fontWeight: 700,
            textShadow: '0 2px 10px rgba(0,0,0,0.3)',
          }}
        >
          {isChinese ? '歡迎使用 InsightVex' : 'Welcome to InsightVex'}
        </Title>
        <Text
          style={{
            color: 'rgba(255, 255, 255, 0.7)',
            fontSize: 16,
          }}
        >
          {isChinese ? 'AI 驅動的商業智慧平台' : 'AI-Powered Business Intelligence Platform'}
        </Text>
      </Space>

      {/* Video Container - 50% width */}
      <div
        style={{
          width: '50%',
          maxWidth: 900,
          minWidth: 300,
          position: 'relative',
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
          background: '#000',
        }}
      >
        {/* Play Button Overlay */}
        {showPlayButton && (
          <div
            onClick={handlePlay}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(0, 0, 0, 0.4)',
              cursor: 'pointer',
              zIndex: 10,
              transition: 'background 0.3s',
            }}
          >
            <div
              style={{
                width: 80,
                height: 80,
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.9)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
                transition: 'transform 0.2s',
              }}
            >
              <PlayCircleOutlined style={{ fontSize: 48, color: '#1890ff' }} />
            </div>
          </div>
        )}

        <video
          ref={videoRef}
          key={videoSrc} // Force re-render when source changes
          src={videoSrc}
          onEnded={handleVideoEnd}
          onPause={handleVideoPause}
          onPlay={handleVideoPlay}
          controls
          style={{
            width: '100%',
            display: 'block',
          }}
          playsInline
        />
      </div>

      {/* Footer Text */}
      <Text
        style={{
          color: 'rgba(255, 255, 255, 0.5)',
          marginTop: 30,
          fontSize: 14,
        }}
      >
        {isChinese ? '觀看完畢後將自動進入登入頁面' : 'You will be redirected to login after the video'}
      </Text>

      {/* Bottom Skip Button for mobile */}
      <Button
        type="primary"
        size="large"
        onClick={handleSkip}
        style={{
          marginTop: 20,
          borderRadius: 8,
          height: 44,
          paddingInline: 32,
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          border: 'none',
        }}
      >
        {isChinese ? '跳過，直接登入' : 'Skip to Login'}
      </Button>
    </div>
  );
}
