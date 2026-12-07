const Alphabet = (function () {
  const Ascii = function (Codes, Length) {
    let Out = "";
    for (let At = 0; At < Length; At += 8192) Out += String.fromCharCode.apply(null, Codes.subarray(At, Math.min(At + 8192, Length)));
    return Out;
  };

  const Base64 = {
    Name: "Base64",
    Encode: function (Bytes) {
      if (Bytes.toBase64) return Bytes.toBase64();
      if (typeof Buffer !== "undefined") return Buffer.from(Bytes.buffer, Bytes.byteOffset, Bytes.length).toString("base64");
      return btoa(Ascii(Bytes, Bytes.length));
    },
    Decode: function (Text) {
      if (Uint8Array.fromBase64) return Uint8Array.fromBase64(Text);
      if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(Text, "base64"));
      const Raw = atob(Text);
      const Out = new Uint8Array(Raw.length);
      for (let At = 0; At < Raw.length; At++) Out[At] = Raw.charCodeAt(At);
      return Out;
    }
  };

  const Table = function (Symbols) {
    const Back = new Int16Array(65536).fill(-1);
    const Codes = new Uint16Array(Symbols.length);
    for (let At = 0; At < Symbols.length; At++) {
      Codes[At] = Symbols.charCodeAt(At);
      Back[Codes[At]] = At;
    }
    return { Codes: Codes, Back: Back };
  };

  const Bad = function () {
    const Error = new globalThis.Error("Not this alphabet");
    Error.Code = "Alphabet";
    return Error;
  };

  const Z85Set = Table("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#");

  const Z85 = {
    Name: "Z85",
    Encode: function (Bytes) {
      const Pad = (4 - (Bytes.length % 4)) % 4;
      const Blocks = (Bytes.length + Pad) / 4;
      const Out = new Uint16Array(1 + Blocks * 5);
      Out[0] = 48 + Pad;
      let Put = 1;
      for (let Block = 0; Block < Blocks; Block++) {
        const At = Block * 4;
        let Value = 0;
        for (let Step = 0; Step < 4; Step++) Value = Value * 256 + (At + Step < Bytes.length ? Bytes[At + Step] : 0);
        for (let Step = 4; Step >= 0; Step--) {
          Out[Put + Step] = Z85Set.Codes[Value % 85];
          Value = Math.floor(Value / 85);
        }
        Put += 5;
      }
      return Ascii(Out, Out.length);
    },
    Decode: function (Text) {
      const Pad = Text.charCodeAt(0) - 48;
      if (!(Pad >= 0 && Pad <= 3) || (Text.length - 1) % 5) throw Bad();
      const Blocks = (Text.length - 1) / 5;
      const Full = new Uint8Array(Blocks * 4);
      for (let Block = 0; Block < Blocks; Block++) {
        let Value = 0;
        for (let Step = 0; Step < 5; Step++) {
          const Digit = Z85Set.Back[Text.charCodeAt(1 + Block * 5 + Step)];
          if (Digit < 0) throw Bad();
          Value = Value * 85 + Digit;
        }
        if (Value > 4294967295) throw Bad();
        for (let Step = 3; Step >= 0; Step--) {
          Full[Block * 4 + Step] = Value & 255;
          Value = Math.floor(Value / 256);
        }
      }
      if (Pad > Full.length) throw Bad();
      return Full.subarray(0, Full.length - Pad);
    }
  };

  const Printable = (function () {
    let Out = "";
    for (let Code = 32; Code < 127; Code++) if (Code !== 34 && Code !== 92) Out += String.fromCharCode(Code);
    return Out;
  })();

  const B93Set = Table(Printable);
  const Spare = 93 * 93 - 8192;

  const Base93 = {
    Name: "Base93",
    Encode: function (Bytes) {
      const Out = new Uint16Array(Math.ceil(Bytes.length * 16 / 13) + 2);
      const Codes = B93Set.Codes;
      let Put = 0;
      let Bits = 0;
      let Count = 0;
      for (let At = 0; At < Bytes.length; At++) {
        Bits |= Bytes[At] << Count;
        Count += 8;
        if (Count > 13) {
          let Value = Bits & 8191;
          if (Value >= Spare) {
            Bits >>>= 13;
            Count -= 13;
          } else {
            Value = Bits & 16383;
            Bits >>>= 14;
            Count -= 14;
          }
          Out[Put++] = Codes[Value % 93];
          Out[Put++] = Codes[(Value / 93) | 0];
        }
      }
      if (Count) {
        Out[Put++] = Codes[Bits % 93];
        if (Count > 7 || Bits > 92) Out[Put++] = Codes[(Bits / 93) | 0];
      }
      return Ascii(Out, Put);
    },
    Decode: function (Text) {
      const Out = new Uint8Array(Math.ceil(Text.length * 14 / 16) + 1);
      const Back = B93Set.Back;
      let Put = 0;
      let Bits = 0;
      let Count = 0;
      let Value = -1;
      for (let At = 0; At < Text.length; At++) {
        const Digit = Back[Text.charCodeAt(At)];
        if (Digit < 0) throw Bad();
        if (Value < 0) {
          Value = Digit;
          continue;
        }
        Value += Digit * 93;
        Bits |= Value << Count;
        Count += (Value & 8191) >= Spare ? 13 : 14;
        do {
          Out[Put++] = Bits & 255;
          Bits >>>= 8;
          Count -= 8;
        } while (Count > 7);
        Value = -1;
      }
      if (Value >= 0) Out[Put++] = (Bits | (Value << Count)) & 255;
      return Out.subarray(0, Put);
    }
  };

  const Unsafe = [];
  const Slot = new Int8Array(128).fill(-1);
  for (let Code = 0; Code < 128; Code++) {
    if (Code < 32 || Code === 34 || Code === 92 || Code === 127) {
      Slot[Code] = Unsafe.length;
      Unsafe.push(Code);
    }
  }
  const Wide = 256;
  const Last = Wide + Unsafe.length * 32;

  const Base122 = {
    Name: "Base122",
    Encode: function (Bytes) {
      const Total = Bytes.length * 8;
      const Out = new Uint16Array(Math.ceil(Total / 7) + 1);
      let Put = 0;
      let Have = 0;
      let Acc = 0;
      let Read = 0;
      let Spot = 0;
      const Take = function (Size) {
        while (Have < Size) {
          Acc = ((Acc & 0xffff) << 8) | (Read < Bytes.length ? Bytes[Read] : 0);
          Read++;
          Have += 8;
        }
        Have -= Size;
        Spot += Size;
        return (Acc >>> Have) & ((1 << Size) - 1);
      };
      while (Spot < Total) {
        const Value = Take(7);
        const Index = Slot[Value];
        if (Index < 0) Out[Put++] = Value;
        else if (Spot >= Total) Out[Put++] = Last + Index;
        else Out[Put++] = Wide + Index * 32 + Take(5);
      }
      return Ascii(Out, Put);
    },
    Decode: function (Text) {
      const Out = new Uint8Array(Math.ceil(Text.length * 12 / 8) + 1);
      let Put = 0;
      let Acc = 0;
      let Have = 0;
      const Give = function (Value, Size) {
        Acc = ((Acc & 0xffff) << Size) | Value;
        Have += Size;
        while (Have >= 8) {
          Have -= 8;
          Out[Put++] = (Acc >>> Have) & 255;
        }
      };
      for (let At = 0; At < Text.length; At++) {
        const Code = Text.charCodeAt(At);
        if (Code < 128) {
          if (Slot[Code] >= 0) throw Bad();
          Give(Code, 7);
        } else if (Code >= Wide && Code < Last) {
          const Index = (Code - Wide) >> 5;
          Give(Unsafe[Index], 7);
          Give((Code - Wide) & 31, 5);
        } else if (Code >= Last && Code < Last + Unsafe.length) {
          Give(Unsafe[Code - Last], 7);
        } else throw Bad();
      }
      return Out.subarray(0, Put);
    }
  };

  const Wire = function (Text) {
    const Json = JSON.stringify(Text);
    if (typeof Buffer !== "undefined") return Buffer.byteLength(Json, "utf8");
    return new TextEncoder().encode(Json).length;
  };

  return { Base64: Base64, Z85: Z85, Base93: Base93, Base122: Base122, All: [Base64, Z85, Base93, Base122], Wire: Wire };
})();

if (typeof module !== "undefined") module.exports = Alphabet;
