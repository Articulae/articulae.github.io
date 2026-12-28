"""Make the self-contained reference pack with Kokoro v1.0. See docs/assets.md."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

import numpy as np
import onnx
import onnxruntime as ort

base = Path(sys.argv[1])
for filename, digest in (
    ("kokoro.onnx", "8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb"),
    ("af_heart.bin", "d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b"),
    ("tokenizer.json", "77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34"),
):
    if hashlib.sha256((base / filename).read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected asset: {filename}")

model = onnx.load(base / "kokoro.onnx")
# Expose the model's own pre-cumsum duration predictions (one per token).
model.graph.output.append(onnx.helper.make_tensor_value_info(
    "/encoder/Gather_output_0", onnx.TensorProto.INT64, [None]))
opt = ort.SessionOptions()
opt.intra_op_num_threads = 3
session = ort.InferenceSession(model.SerializeToString(), opt, providers=["CPUExecutionProvider"])
del model
vocab = json.loads((base / "tokenizer.json").read_text())["model"]["vocab"]
styles = np.fromfile(base / "af_heart.bin", np.float32).reshape(-1, 256)
symbols = {"aɪ":"I","ɔɪ":"Y","eɪ":"A","aʊ":"W","oʊ":"O","tʃ":"ʧ","dʒ":"ʤ","ɝ":"ɜɹ","ɚ":"əɹ"}
# Consonants without a sustainable independent sound need a carrier vowel.
carriers = {"p", "t", "k", "b", "d", "ɡ", "tʃ", "dʒ", "w", "j", "h"}
# Isolated one- and two-token inputs can cause an extra syllable. Give the
# synthesizer context and discard the entire lead-in at a silent boundary.
LEAD = "wˈʌn. tˈu. "
FRAME = 600
RATE = 24000

def synthesize(message, speed, lead=True):
    token = "$" + (LEAD if lead else "") + message + ".$"
    ids = [vocab[c] for c in token]
    wave, counts = session.run(None, {
        "input_ids": np.array([ids],np.int64), "style":styles[[len(token)-4]],
        "speed":np.array([speed],np.float32)})
    wave = wave.flatten()
    if len(wave) != sum(counts)*FRAME or not np.isfinite(wave).all():
        raise ValueError("Unexpected synthesis output")
    first = 1 + (len(LEAD) if lead else 0)
    start = np.r_[0,counts.cumsum()*FRAME]
    return wave,start[first:],counts[first-2:first].sum() if lead else 0

def sustain(phone):
    """Extend a short region of stable frication or a sonorant from a
    synthetic carrier. No following vowel belongs to these examples."""
    from scipy.signal import butter, sosfilt
    length = 13200
    def normalized(x):
        return x / max(np.std(x), 1e-7)
    def region(text, first, last, index=0):
        wave,starts,_=synthesize(text,.8)
        return wave[starts[index]+int(first*FRAME):starts[index]+int(last*FRAME)].astype(np.float64)
    def noise(p):
        # Short time spectra of the coda, after the strong vowel has ended.
        x=region("ˈæ"+p+p,-1,3.5,2)
        x=sosfilt(butter(3,1300,fs=RATE,btype="highpass",output="sos"),x)
        frames=np.lib.stride_tricks.sliding_window_view(x,480)[::120]
        magnitudes=np.sqrt(np.mean(abs(np.fft.rfft(frames*np.hanning(480)))**2,axis=0))
        spectrum=np.interp(np.fft.rfftfreq(length),np.fft.rfftfreq(480),magnitudes)
        rng=np.random.default_rng(ord(p))
        return normalized(np.fft.irfft(np.fft.rfft(rng.standard_normal(length))*spectrum))
    def voiced(p):
        first,last={"m":(-2.85,-.65),"n":(-3.5,-.45),"ŋ":(-2.9,-.1),
                    "ɹ":(-3.3,-.6),"l":(-3.35,-.6),"v":(-3.8,-.5),
                    "ð":(-3.95,-1.9)}[p]
        x=region(p+"ˈi",first,last)
        if p in "vð":
            x=sosfilt(butter(4,1600,fs=RATE,output="sos"),x)
        # Waveform-similarity overlap add. Choose the phase of each new
        # 20 ms grain using the overlapping 10 ms of the previous one.
        w=240
        wave=x[:w*2]
        blend=np.sin(np.linspace(0,np.pi/2,w))**2
        while len(wave)<length:
            n=int((len(x)-2*w-240)*len(wave)/length)
            candidates=np.lib.stride_tricks.sliding_window_view(x[n:n+w+240],w)
            idx=n+np.argmax((candidates @ wave[-w:])/(np.linalg.norm(candidates,axis=1)+1e-9))
            wave[-w:]=wave[-w:]*(1-blend)+x[idx:idx+w]*blend
            wave=np.r_[wave,x[idx+w:idx+2*w]]
        # Light pitch contour to avoid a perfectly stationary buzz.
        t=np.linspace(0,1,length)
        return normalized(np.interp((t+.04*t*(1-t))*(length-1),np.arange(len(wave)),wave))
    if phone in "θsfʃ":
        wave=noise(phone)
    elif phone in "ðvzʒ":
        wave=voiced("ð" if phone=="ð" else "v")
        wave+=noise(phone)*{"ð":.31,"v":.26,"z":.87,"ʒ":.85}[phone]
    else:
        wave=voiced(phone)
    envelope=np.interp(np.linspace(0,1,length),[0,.12,.32,.6,.8,.93,1],[0,.8,1,.9,.76,.47,0])
    return np.pad(wave*envelope, (720,1200))

def render(key, words):
    alone=key.startswith("/")
    parts=[]
    message=""
    for index, word in enumerate(words):
        if index:
            message+=" "
        for sound in word:
            parts.append(len(message))
            phone=sound.lstrip("ˈˌ")
            stress=sound[:len(sound)-len(phone)]
            if alone and phone not in carriers and phone not in ("ə","ɚ"):
                stress="ˈ"
            message+=stress + symbols.get(phone,phone)
            if alone and phone in carriers:
                message+="ə"
    if alone and phone in "θðszfvʃʒmnŋlɹ":
        wave=sustain(phone)
        wave=wave*.82/np.max(abs(wave))
        return wave.astype(np.float32),[len(wave)/24]
    lead=len(words)==1 or len(message)<8
    wave,starts,pause=synthesize(message,.82 if alone else .9 if lead else .92,lead)
    split=0
    if lead:
        low=starts[0]-FRAME*(pause+1)
        energy=np.convolve(abs(wave[low:starts[0]]),np.ones(480)/480,mode="valid")
        split=low+energy.argmin()+240
    active=np.flatnonzero(abs(wave[split:])>.004)+split
    if not len(active):
        raise ValueError("No sound for "+key)
    begin=max(split,active[0]-960)
    end=min(len(wave),active[-1]+1536)
    wave=wave[begin:end].copy()
    wave[:144]*=np.linspace(0,1,144)
    wave[-192:]*=np.linspace(1,0,192)
    wave*=.86/max(np.max(abs(wave)),.065)
    # The predictor includes context and padding. Trim endpoint silence,
    # include some word-boundary anticipation, then constrain to a monotone
    # teaching timeline. These are synthetic timings, not measured contacts.
    boundaries=[0]
    for i,part in enumerate(parts[1:],1):
        onset=int(starts[part])-begin-2*FRAME
        if message[part-1]==" ":
            onset-=int((starts[part]-starts[part-1])*.4)
        boundaries.append(max(boundaries[-1]+360,min(onset,len(wave)-(len(parts)-i)*360)))
    durations=np.diff(boundaries+[len(wave)])/24
    if np.min(durations)<=0 or len(wave)<1800:
        raise ValueError("Invalid duration for "+key)
    return wave, durations.round(3).tolist()

bank = bytearray()
catalog = {}
with tempfile.TemporaryDirectory() as folder:
    path = Path(folder)/"sample.mp3"
    for key, words in json.loads((base/"catalog.json").read_text()).items():
        audio, durations = render(key, words)
        subprocess.run(["ffmpeg","-loglevel","error","-f","f32le","-ar","24000","-ac","1","-i","-",
                        "-codec:a","libmp3lame","-b:a","80k","-y",str(path)],input=audio.tobytes(),check=True)
        clip = path.read_bytes()
        peaks = [int(np.abs(group).max()*100) for group in np.array_split(audio,100)]
        catalog[key] = [len(bank),len(clip),durations,peaks]
        bank += clip
        if len(words)>2 or key.startswith("/") or len(catalog)%10==0:
            print(key, round(len(audio)/24000,2), flush=True)
dest=Path(sys.argv[2]) if len(sys.argv)>2 else Path("apps/web/public/audio")
(dest/"english.pack").write_bytes(bank)
(dest/"english.json").write_text(json.dumps(catalog,ensure_ascii=False,separators=(",",":")))
print(len(catalog),"clips",len(bank),"bytes")
