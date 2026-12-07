const Voice = (function () {
  const Rate = 48000;
  const Frame = 960;
  const Most = 4;
  const Keep = 25;

  const Fail = function (Code, Message) {
    const Error = new globalThis.Error(Message);
    Error.Code = Code;
    return Error;
  };

  const Pack = function (Seq, Frames) {
    let Size = 3;
    Frames.forEach(function (Bytes) { Size += 2 + Bytes.length; });
    const Out = new Uint8Array(Size);
    Out[0] = (Seq >> 8) & 255;
    Out[1] = Seq & 255;
    Out[2] = Frames.length;
    let At = 3;
    Frames.forEach(function (Bytes) {
      Out[At] = (Bytes.length >> 8) & 255;
      Out[At + 1] = Bytes.length & 255;
      Out.set(Bytes, At + 2);
      At += 2 + Bytes.length;
    });
    return Alphabet.Base93.Encode(Out);
  };

  const Unpack = function (Text) {
    const Bytes = Alphabet.Base93.Decode(Text);
    if (Bytes.length < 3) throw Fail("Packet", "Short packet");
    const Seq = (Bytes[0] << 8) | Bytes[1];
    const Count = Bytes[2];
    const Frames = [];
    let At = 3;
    for (let Index = 0; Index < Count; Index++) {
      if (At + 2 > Bytes.length) throw Fail("Packet", "Cut packet");
      const Length = (Bytes[At] << 8) | Bytes[At + 1];
      if (At + 2 + Length > Bytes.length) throw Fail("Packet", "Cut packet");
      Frames.push(Bytes.slice(At + 2, At + 2 + Length));
      At += 2 + Length;
    }
    return { Seq: Seq, Frames: Frames };
  };

  const Newer = function (Seq, Than) {
    if (Than === null || Than === undefined) return true;
    const Gap = (Seq - Than + 65536) % 65536;
    return Gap > 0 && Gap < 32768;
  };

  const Create = function (Options) {
    const Room = Options.Room;
    const Me = Options.Me;
    const Speaker = Options.Speaker;
    const Limit = Options.Most || Most;
    const Told = Options.Changed || function () {};
    const Peers = new Map();
    const Heard = new Map();
    const Offs = [];
    let Outbox = [];
    let Next = 0;
    let Sending = false;
    let Muted = false;
    let Mic = null;
    let Joined = 0;
    let Stopped = false;

    const Pump = function () {
      if (Sending || Stopped || Muted || !Outbox.length) return;
      if (Outbox.length > Keep) Outbox = Outbox.slice(-Keep);
      const Batch = Outbox;
      Outbox = [];
      Sending = true;
      Room.Send("Voice", Pack(Batch[0].Seq, Batch.map(function (Item) { return Item.Bytes; }))).catch(function () {}).then(function () {
        Sending = false;
        Pump();
      });
    };

    const Take = function (Bytes) {
      if (Stopped || Muted || !Bytes || !Bytes.length || Bytes.length > 1200) return;
      Outbox.push({ Seq: Next, Bytes: Bytes });
      Next = (Next + 1) % 65536;
      Pump();
    };

    const Others = function () {
      return Array.from(Peers.keys()).filter(function (Who) { return Who !== Me; });
    };

    const Order = function () {
      return Array.from(Peers.entries()).sort(function (A, B) { return A[1] - B[1] || (A[0] < B[0] ? -1 : 1); }).map(function (Pair) { return Pair[0]; });
    };

    const Full = function () {
      return Joined > 0 && Order().indexOf(Me) >= Limit;
    };

    const Hear = function (Who, Value) {
      if (Who === Me || !Value || Stopped) return;
      let Packet = null;
      try {
        Packet = Unpack(Value);
      } catch (Problem) {
        return;
      }
      Packet.Frames.forEach(function (Bytes, Index) {
        const Seq = (Packet.Seq + Index) % 65536;
        if (!Newer(Seq, Heard.get(Who))) return;
        Heard.set(Who, Seq);
        if (Bytes.length) Speaker.Play(Who, Bytes);
      });
    };

    const Start = async function (Microphone) {
      Offs.push(Room.On("Call", function (Who, At) {
        if (At) Peers.set(Who, At);
        else {
          Peers.delete(Who);
          Heard.delete(Who);
          if (Speaker.Drop) Speaker.Drop(Who);
        }
        Told({ Others: Others(), Full: Full() });
      }));
      Offs.push(Room.On("Voice", Hear));
      Joined = Date.now();
      Peers.set(Me, Joined);
      await Room.Send("Call", Joined);
      Mic = await Microphone(Take);
      if (Stopped && Mic) Mic.Stop();
      Told({ Others: Others(), Full: Full() });
    };

    const Mute = function (On) {
      Muted = Boolean(On);
      if (Muted) Outbox = [];
      if (Mic && Mic.Mute) Mic.Mute(Muted);
      if (Muted) Room.Send("Voice", null).catch(function () {});
      return Muted;
    };

    const Stop = function () {
      if (Stopped) return Promise.resolve();
      Stopped = true;
      Outbox = [];
      Offs.splice(0).forEach(function (Off) { Off(); });
      if (Mic) Mic.Stop();
      if (Speaker.Stop) Speaker.Stop();
      return Room.Leave();
    };

    return { Start: Start, Mute: Mute, Stop: Stop, Others: Others, Full: Full, Muted: function () { return Muted; } };
  };

  const Tap = "class SupTap extends AudioWorkletProcessor { constructor() { super(); this.B = new Float32Array(" + Frame + "); this.N = 0; } process(Inputs) { const C = Inputs[0] && Inputs[0][0]; if (C) { for (let I = 0; I < C.length; I++) { this.B[this.N++] = C[I]; if (this.N === " + Frame + ") { this.port.postMessage(this.B, [this.B.buffer]); this.B = new Float32Array(" + Frame + "); this.N = 0; } } } return true; } } registerProcessor('SupTap', SupTap);";

  const Shape = { codec: "opus", sampleRate: Rate, numberOfChannels: 1, bitrate: 16000, opus: { frameDuration: 20000, usedtx: true, useinbandfec: true, complexity: 5 } };

  const Gear = {
    Can: function () {
      return typeof AudioEncoder === "function" && typeof AudioDecoder === "function" && typeof AudioWorkletNode === "function" && typeof AudioContext === "function" && typeof navigator !== "undefined" && Boolean(navigator.mediaDevices) && typeof navigator.mediaDevices.getUserMedia === "function";
    },

    Mic: async function (Take) {
      const Fit = await AudioEncoder.isConfigSupported(Shape).catch(function () { return { supported: false }; });
      if (!Fit.supported) throw Fail("Support", "Calls Aren't Supported In This Browser");
      const Stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const Context = new AudioContext({ sampleRate: Rate });
      const Url = URL.createObjectURL(new Blob([Tap], { type: "text/javascript" }));
      try {
        await Context.audioWorklet.addModule(Url);
      } finally {
        URL.revokeObjectURL(Url);
      }
      const Source = Context.createMediaStreamSource(Stream);
      const Node = new AudioWorkletNode(Context, "SupTap");
      const Silent = Context.createGain();
      Silent.gain.value = 0;
      Source.connect(Node);
      Node.connect(Silent);
      Silent.connect(Context.destination);
      const Coder = new AudioEncoder({
        output: function (Chunk) {
          const Bytes = new Uint8Array(Chunk.byteLength);
          Chunk.copyTo(Bytes);
          Take(Bytes);
        },
        error: function () {}
      });
      Coder.configure(Shape);
      let Stamp = 0;
      let Quiet = false;
      Node.port.onmessage = function (Event) {
        if (Quiet || Coder.state !== "configured") return;
        const Data = new AudioData({ format: "f32", sampleRate: Rate, numberOfFrames: Event.data.length, numberOfChannels: 1, timestamp: Stamp, data: Event.data });
        Stamp += Math.round(Event.data.length * 1000000 / Rate);
        Coder.encode(Data);
        Data.close();
      };
      if (Context.state === "suspended") Context.resume().catch(function () {});
      return {
        Mute: function (On) {
          Quiet = On;
          Stream.getAudioTracks().forEach(function (Track) { Track.enabled = !On; });
        },
        Stop: function () {
          Node.port.onmessage = null;
          Stream.getTracks().forEach(function (Track) { Track.stop(); });
          try {
            Coder.close();
          } catch (Problem) {}
          Context.close().catch(function () {});
        }
      };
    },

    Speaker: function () {
      const Context = new AudioContext({ sampleRate: Rate });
      const Peers = new Map();
      const Peer = function (Who) {
        if (Peers.has(Who)) return Peers.get(Who);
        const Made = { At: 0, Stamp: 0, Level: 0, Heard: 0 };
        Made.Coder = new AudioDecoder({
          output: function (Data) {
            const Count = Data.numberOfFrames;
            const Samples = new Float32Array(Count);
            Data.copyTo(Samples, { planeIndex: 0, format: "f32-planar" });
            Data.close();
            let Sum = 0;
            for (let Index = 0; Index < Count; Index += 8) Sum += Samples[Index] * Samples[Index];
            Made.Level = Math.sqrt(Sum / Math.ceil(Count / 8));
            Made.Heard = Date.now();
            const Buffer = Context.createBuffer(1, Count, Rate);
            Buffer.copyToChannel(Samples, 0);
            const Node = Context.createBufferSource();
            Node.buffer = Buffer;
            Node.connect(Context.destination);
            const Now = Context.currentTime;
            if (Made.At < Now + 0.03 || Made.At > Now + 0.6) Made.At = Now + 0.12;
            Node.start(Made.At);
            Made.At += Count / Rate;
          },
          error: function () {}
        });
        Made.Coder.configure({ codec: "opus", sampleRate: Rate, numberOfChannels: 1 });
        Peers.set(Who, Made);
        return Made;
      };
      if (Context.state === "suspended") Context.resume().catch(function () {});
      return {
        Play: function (Who, Bytes) {
          const Found = Peer(Who);
          if (Found.Coder.state !== "configured") return;
          Found.Stamp += 20000;
          Found.Coder.decode(new EncodedAudioChunk({ type: "key", timestamp: Found.Stamp, data: Bytes }));
        },
        Level: function (Who) {
          const Found = Peers.get(Who);
          return Found && Date.now() - Found.Heard < 300 ? Found.Level : 0;
        },
        Drop: function (Who) {
          const Found = Peers.get(Who);
          if (!Found) return;
          Peers.delete(Who);
          try {
            Found.Coder.close();
          } catch (Problem) {}
        },
        Resume: function () {
          if (Context.state === "suspended") Context.resume().catch(function () {});
        },
        Stop: function () {
          Peers.forEach(function (Found) {
            try {
              Found.Coder.close();
            } catch (Problem) {}
          });
          Peers.clear();
          Context.close().catch(function () {});
        }
      };
    },

    Tone: function () {
      try {
        const Context = new AudioContext();
        const Gain = Context.createGain();
        Gain.gain.value = 0;
        Gain.connect(Context.destination);
        [440, 480].forEach(function (Pitch) {
          const Wave = Context.createOscillator();
          Wave.frequency.value = Pitch;
          Wave.connect(Gain);
          Wave.start();
        });
        const Start = Context.currentTime + 0.05;
        for (let Round = 0; Round < 15; Round++) {
          const At = Start + Round * 3;
          Gain.gain.setValueAtTime(0, At);
          Gain.gain.linearRampToValueAtTime(0.08, At + 0.05);
          Gain.gain.setValueAtTime(0.08, At + 1);
          Gain.gain.linearRampToValueAtTime(0, At + 1.05);
        }
        return function () { Context.close().catch(function () {}); };
      } catch (Problem) {
        return function () {};
      }
    }
  };

  return { Create: Create, Pack: Pack, Unpack: Unpack, Newer: Newer, Gear: Gear, Most: Most, Keep: Keep };
})();

if (typeof module !== "undefined") module.exports = Voice;
