/**
 * Audio Test Utilities
 * Helpers to test microphone and speech recognition
 */

/**
 * Test if microphone is available and working
 */
export async function testMicrophone(): Promise<{
  success: boolean;
  error?: string;
  deviceInfo?: MediaDeviceInfo[];
}> {
  try {
    // Check if getUserMedia is available
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return {
        success: false,
        error: 'getUserMedia API niet beschikbaar (gebruik HTTPS)',
      };
    }

    // Get audio devices
    const devices = await navigator.mediaDevices.enumerateDevices();
    const audioInputs = devices.filter(device => device.kind === 'audioinput');

    console.log('[AudioTest] Audio input devices:', audioInputs);

    if (audioInputs.length === 0) {
      return {
        success: false,
        error: 'Geen audio input apparaten gevonden',
        deviceInfo: audioInputs,
      };
    }

    // Try to get audio stream
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    console.log('[AudioTest] Audio stream obtained:', stream);

    // Test audio level
    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(stream);
    const analyzer = audioContext.createAnalyser();
    source.connect(analyzer);

    analyzer.fftSize = 256;
    const bufferLength = analyzer.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    // Sample audio for 1 second
    let maxVolume = 0;
    const sampleDuration = 1000;
    const sampleInterval = 100;
    let samplesCount = 0;

    await new Promise<void>((resolve) => {
      const interval = setInterval(() => {
        analyzer.getByteFrequencyData(dataArray);
        const volume = dataArray.reduce((a, b) => a + b, 0) / bufferLength;
        maxVolume = Math.max(maxVolume, volume);
        samplesCount++;

        console.log('[AudioTest] Volume sample:', volume, 'max:', maxVolume);

        if (samplesCount >= sampleDuration / sampleInterval) {
          clearInterval(interval);
          resolve();
        }
      }, sampleInterval);
    });

    // Clean up
    stream.getTracks().forEach(track => track.stop());
    await audioContext.close();

    console.log('[AudioTest] Max volume detected:', maxVolume);

    if (maxVolume < 5) {
      return {
        success: false,
        error: 'Microfoon werkt maar detecteert geen geluid (is je microfoon gemute?)',
        deviceInfo: audioInputs,
      };
    }

    return {
      success: true,
      deviceInfo: audioInputs,
    };

  } catch (error) {
    console.error('[AudioTest] Microphone test failed:', error);

    if (error instanceof DOMException) {
      if (error.name === 'NotAllowedError') {
        return {
          success: false,
          error: 'Microfoon toegang geweigerd door gebruiker',
        };
      } else if (error.name === 'NotFoundError') {
        return {
          success: false,
          error: 'Geen microfoon gevonden',
        };
      } else if (error.name === 'NotReadableError') {
        return {
          success: false,
          error: 'Microfoon wordt gebruikt door andere applicatie',
        };
      } else {
        return {
          success: false,
          error: `Microfoon fout: ${error.message}`,
        };
      }
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Onbekende fout',
    };
  }
}

/**
 * Test speech recognition availability
 */
export function testSpeechRecognition(): {
  available: boolean;
  vendor?: string;
  error?: string;
} {
  const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;

  if (!SpeechRecognition) {
    return {
      available: false,
      error: 'Web Speech API niet ondersteund in deze browser',
    };
  }

  const vendor = window.SpeechRecognition ? 'native' : 'webkit';

  return {
    available: true,
    vendor,
  };
}

/**
 * Run complete diagnostics
 */
export async function runDiagnostics(): Promise<{
  microphone: Awaited<ReturnType<typeof testMicrophone>>;
  speechRecognition: ReturnType<typeof testSpeechRecognition>;
  browser: {
    name: string;
    version: string;
    isSecureContext: boolean;
  };
}> {
  const micTest = await testMicrophone();
  const speechTest = testSpeechRecognition();

  // Detect browser
  const ua = navigator.userAgent;
  let browserName = 'Unknown';
  let browserVersion = 'Unknown';

  if (ua.indexOf('Chrome') > -1) {
    browserName = 'Chrome';
    browserVersion = ua.match(/Chrome\/([0-9.]+)/)?.[1] || 'Unknown';
  } else if (ua.indexOf('Safari') > -1) {
    browserName = 'Safari';
    browserVersion = ua.match(/Version\/([0-9.]+)/)?.[1] || 'Unknown';
  } else if (ua.indexOf('Firefox') > -1) {
    browserName = 'Firefox';
    browserVersion = ua.match(/Firefox\/([0-9.]+)/)?.[1] || 'Unknown';
  } else if (ua.indexOf('Edge') > -1) {
    browserName = 'Edge';
    browserVersion = ua.match(/Edge\/([0-9.]+)/)?.[1] || 'Unknown';
  }

  console.log('[Diagnostics] Complete report:', {
    microphone: micTest,
    speechRecognition: speechTest,
    browser: {
      name: browserName,
      version: browserVersion,
      isSecureContext: window.isSecureContext,
    },
  });

  return {
    microphone: micTest,
    speechRecognition: speechTest,
    browser: {
      name: browserName,
      version: browserVersion,
      isSecureContext: window.isSecureContext,
    },
  };
}
