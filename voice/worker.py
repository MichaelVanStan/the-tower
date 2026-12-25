"""Local speech-to-text. Reads one JSON request per line, answers with one JSON line. Audio never leaves this machine."""
import ctypes, glob, json, os, sys, sysconfig, time
# The NVIDIA libraries come from pip, where nothing looks for them by itself. Without them, the CPU is used.
nvidia = os.path.join(sysconfig.get_paths()['purelib'], 'nvidia')
if sys.platform == 'win32':
    for d in glob.glob(os.path.join(nvidia, '*', 'bin')): os.add_dll_directory(d); os.environ['PATH'] = d + os.pathsep + os.environ['PATH']
elif sys.platform == 'linux':
    left = glob.glob(os.path.join(nvidia, '*', 'lib', '*.so*'))
    for _ in range(4):      # they need each other, so go round until the rest has loaded
        for f in left[:]:
            try: ctypes.CDLL(f, mode=ctypes.RTLD_GLOBAL); left.remove(f)
            except OSError: pass
from faster_whisper import WhisperModel, decode_audio
MODEL = os.environ.get('VOICE_MODEL') or 'large-v3-turbo'
if '--download' in sys.argv: from faster_whisper import download_model; download_model(MODEL); sys.exit()
def load():
    if os.environ.get('VOICE_DEVICE') != 'cpu' and sys.platform != 'darwin':
        try:
            m = WhisperModel(MODEL, device='cuda', compute_type='int8_float16', local_files_only=True)
            import numpy as np; list(m.transcribe(np.zeros(16000, 'float32'), language='en')[0]); return m, 'gpu'
        except Exception as e: print(f'GPU unavailable, using the CPU: {e}', file=sys.stderr, flush=True)
    return WhisperModel(MODEL, device='cpu', compute_type='int8', cpu_threads=min(8, os.cpu_count() or 4), local_files_only=True), 'cpu'
model, where = load(); print(json.dumps({'ready': where}), flush=True)
for line in sys.stdin:
    q = json.loads(line); t = time.time()
    try:
        live, sound = q.get('live'), decode_audio(q['path']); total = len(sound) / 16000; start = min(max(float(q.get('from') or 0), 0), total); sound = sound[int(start * 16000):]
        # The names end in a full stop on purpose: without it, the model copies the list's style and drops full stops.
        seg = list(model.transcribe(sound, language='en', beam_size=1 if live else 5, vad_filter=True, hotwords=f"{q['words']}." if q.get('words') else None, condition_on_previous_text=False)[0]) if len(sound) > 1600 else []
        # Live: once there is plenty to go on, sentences that ended a while ago are settled, so a long recording stays quick.
        done = [s for s in seg[:-1] if s.end < total - start - 3] if live and total - start > 15 else []; say = lambda ss: ' '.join(s.text.strip() for s in ss).strip()
        out = {'text': say(seg[len(done):]), 'seconds': round(total, 2), **({'kept': say(done), 'at': round(start + done[-1].end, 2)} if done else {})}
    except Exception as e: out = {'error': str(e)[:200]}
    print(json.dumps({'id': q['id'], 'ms': round((time.time() - t) * 1000), 'on': where, **out}), flush=True)
