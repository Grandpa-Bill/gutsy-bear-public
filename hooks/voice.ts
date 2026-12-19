// Gutsy Bear's own voice: a Windows voice, made deeper and a bit growly on the
// person's computer. It is played from memory and never saved. The voice itself
// is asked for a low pitch: stretching the sound to deepen it slurs the words.
// The lines arrive on standard input as JSON, so they are only ever data.
// Only single quotes in here: the script is passed as one argument.

// Each sentence is read out on its own, so its last word can be found: there the
// pitch slides up a little, for a slight cottage country lilt.
const GROWL = `
public static class GutsyBear {
  const int Rate = 22050;
  const double Slow = 1.0, Lilt = 0.2, LiltSeconds = 0.5, Linger = 0.2;
  static System.Collections.Generic.List<double> made = new System.Collections.Generic.List<double>();
  static double low = 0;
  static double soft = 1 - System.Math.Exp(-2 * System.Math.PI * 180 / Rate);

  static int At(byte[] pcm, int i) { return System.BitConverter.ToInt16(pcm, i * 2); }

  static double Between(byte[] pcm, double at) {
    int k = (int)at;
    if (at < 0 || k + 1 >= pcm.Length / 2) return 0;
    return At(pcm, k) + (At(pcm, k + 1) - At(pcm, k)) * (at - k);
  }

  static void Growl(double v) {
    v *= 1 + 0.18 * System.Math.Sin(2 * System.Math.PI * 32 * made.Count / Rate);
    low += soft * (v - low);
    made.Add(v + 0.5 * low);
  }

  // Where the next slice fits best onto the sound so far, so no seam is heard.
  static double Fit(byte[] pcm, double was, double wasStep, double at, double step, int slice) {
    double best = -2, shift = 0;
    for (int d = -150; d <= 150; d += 3) {
      double ab = 0, aa = 1, bb = 1;
      for (int i = 0; i < slice; i += 4) {
        double a = Between(pcm, was + i * wasStep), b = Between(pcm, at + d + i * step);
        ab += a * b; aa += a * a; bb += b * b;
      }
      double fit = ab / System.Math.Sqrt(aa * bb);
      if (fit > best) { best = fit; shift = d; }
    }
    return shift;
  }

  public static void Add(byte[] pcm, bool isSentence, int pauseMs) {
    // Speakers can miss the start of a sound as they wake up.
    if (made.Count == 0) for (int i = 0; i < Rate * 3 / 10; i++) made.Add(0);
    int start = 0, end = pcm.Length / 2 - 1, quiet = Rate * 8 / 100;
    while (end > 0 && System.Math.Abs(At(pcm, end)) < 150) end--;
    while (start < end && System.Math.Abs(At(pcm, start)) < 150) start++;
    double slide = System.Math.Min(Rate * LiltSeconds, (end - start) * 0.6);
    double at = System.Math.Max(0, start - Rate / 100), turn = isSentence ? end - slide : end;
    for (; at < turn; at += Slow) Growl(Between(pcm, at));
    // The end is laid down in short slices, each a little higher than the last
    // but no faster, so the last syllable is never rushed.
    int slice = Rate / 50;
    double was = at, wasStep = Slow;
    while (at < end + quiet) {
      double near = isSentence ? System.Math.Min(1, 1 - (end - at) / slide) : 0;
      double step = Slow * (1 + Lilt * near);
      double from = at + Fit(pcm, was, wasStep, at, step, slice);
      for (int i = 0; i < slice; i++) {
        double mix = 0.5 - 0.5 * System.Math.Cos(System.Math.PI * i / slice);
        Growl((1 - mix) * Between(pcm, was + i * wasStep) + mix * Between(pcm, from + i * step));
      }
      was = from + slice * step;
      wasStep = step;
      at += slice * Slow * (1 - Linger * near);
    }
    // The quiet kept after the last sound is part of the pause.
    for (int i = (int)(quiet / Slow); i < Rate / 1000.0 * pauseMs; i++) made.Add(0);
  }

  // His mouth, a mark every 80 ms: open where he is louder than just around it,
  // which is on the vowels, and never open for long.
  public static string Mouth() {
    int tick = Rate * 80 / 1000, n = made.Count / tick, open = 0;
    var loud = new double[n];
    double peak = 0;
    for (int i = 0; i < n; i++) {
      for (int k = 0; k < tick; k++) loud[i] += made[i * tick + k] * made[i * tick + k] / tick;
      loud[i] = System.Math.Sqrt(loud[i]);
      peak = System.Math.Max(peak, loud[i]);
    }
    var marks = new System.Text.StringBuilder();
    for (int i = 0; i < n; i++) {
      double near = 0; int count = 0;
      for (int k = System.Math.Max(0, i - 2); k <= System.Math.Min(n - 1, i + 2); k++) { near += loud[k]; count++; }
      bool isOpen = loud[i] > 0.15 * peak && loud[i] > 0.95 * near / count && open < 3;
      open = isOpen ? open + 1 : 0;
      marks.Append((char)(isOpen ? 45 : 95));
    }
    return marks.ToString();
  }

  public static System.IO.MemoryStream Wav() {
    int size = made.Count * 2;
    var wav = new System.IO.MemoryStream();
    var to = new System.IO.BinaryWriter(wav);
    to.Write(0x46464952); to.Write(36 + size); to.Write(0x45564157);
    to.Write(0x20746D66); to.Write(16); to.Write((short)1); to.Write((short)1);
    to.Write(Rate); to.Write(Rate * 2); to.Write((short)2); to.Write((short)16);
    to.Write(0x61746164); to.Write(size);
    double peak = 200;
    foreach (double v in made) peak = System.Math.Max(peak, System.Math.Abs(v));
    foreach (double v in made) to.Write((short)(v * 27850 / peak));
    to.Flush();
    wav.Position = 0;
    return wav;
  }
}`

const SCRIPT = `
$ErrorActionPreference = 'Stop'
$lines = @([Console]::In.ReadToEnd() | ConvertFrom-Json | ForEach-Object { $_ })
Add-Type -AssemblyName System.Speech
Add-Type -TypeDefinition '${GROWL}'
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$male = $voice.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Gender -eq 'Male' -and $_.VoiceInfo.Culture.Name -like 'en-*' } | Select-Object -First 1
if ($male) { $voice.SelectVoice($male.VoiceInfo.Name) }
# Comes out at about 250 syllables a minute, the pauses aside.
$voice.Rate = 0
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($line in $lines) {
  $pcm = New-Object System.IO.MemoryStream
  $voice.SetOutputToAudioStream($pcm, $format)
  $voice.SpeakSsml('<speak version=''1.0'' xmlns=''http://www.w3.org/2001/10/synthesis'' xml:lang=''en-US''><prosody pitch=''-32%''>' + [System.Security.SecurityElement]::Escape($line) + '</prosody></speak>')
  $voice.SetOutputToNull()
  $isSentence = $line -match '[.!?]\\W*$'
  $pause = if ($isSentence) { 1000 } else { 350 }
  [GutsyBear]::Add($pcm.ToArray(), $isSentence, $pause)
}
$voice.Dispose()
$wav = [GutsyBear]::Wav()
$player = New-Object System.Media.SoundPlayer($wav)
$player.Load()
[Console]::Out.WriteLine('mouth:' + [GutsyBear]::Mouth())
[Console]::Out.Flush()
$player.PlaySync()
`

export const VOICE_COMMAND = [
  'powershell.exe',
  '-NoProfile',
  '-NonInteractive',
  '-Command',
  SCRIPT,
] as const

// Words a Windows voice gets wrong, spelled so it says them nearly right. Only
// what is heard changes, never what is drawn.
const SPOKEN: Readonly<Record<string, string>> = {
  'skuhm-heest': 'Skumheest',
  klahowya: 'Klahhowyah',
  mahsi: 'mah see',
  hiyu: 'hi you',
  tenas: 'tennis',
  eulachon: 'you la con',
  pasiooks: 'puh see ukes',
}

const asSpoken = (line: string) =>
  line.replace(
    /\b(?:skuhm-heest|klahowya|mahsi|hiyu|tenas|eulachon|pasiooks)\b/gi,
    word => SPOKEN[word.toLowerCase()] ?? word,
  )

// What the script prints as the sound starts: '-' is open, '_' is closed.
export const MOUTH = /mouth:([-_]+)\s/
export const MOUTH_MS = 80

const pieces = (text: string) =>
  text.split(/\n|(?<=[.!?])\s+(?=["“‘A-Z0-9])/)

// A mouth for a voice that does not say how it moves: a flap a syllable or so.
export const mouthFor = (text: string) =>
  pieces(text)
    .map(piece => '--_'.repeat(piece.match(/[aeiouy]+/gi)?.length ?? 1))
    .join('_____')

// One entry a sentence or line, as he pauses after each: longer after a full
// stop. In plain ASCII, whatever the console's own encoding is.
export const asInput = (text: string) =>
  JSON.stringify(
    pieces(text).map(asSpoken),
  ).replace(
    /[\u0080-\uffff]/g,
    c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )
