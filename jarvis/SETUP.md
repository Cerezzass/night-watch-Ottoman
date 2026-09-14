# ADIM 1 — Kurulum

## 1. Sanal ortam (venv)

Proje klasörüne girin:

```bash
cd jarvis
```

### Windows (PowerShell / CMD)

```bash
python -m venv venv
venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

### Linux / macOS

```bash
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

## 2. .env dosyası

```bash
# Windows
copy .env.example .env

# Linux / macOS
cp .env.example .env
```

`.env` içinde `GEMINI_API_KEY` değerini kendi anahtarınızla değiştirin.

## 3. PyAudio Windows hatası

`PyAudio` derleme hatası alırsanız (ör. `error: Microsoft Visual C++ 14.0 is required`):

**Yöntem A — pipwin (önerilen):**

```bash
pip install pipwin
pipwin install pyaudio
```

**Yöntem B — hazır wheel:**

1. Python sürümünüze uygun wheel indirin: https://www.lfd.uci.edu/~gohlke/pythonlibs/#pyaudio  
   Örnek: `PyAudio‑0.2.14‑cp312‑cp312‑win_amd64.whl`
2. Kurun:

```bash
pip install PyAudio‑0.2.14‑cp312‑cp312‑win_amd64.whl
```

**Yöntem C — Build Tools:**  
[Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) kurup `pip install PyAudio` tekrar deneyin.

Linux'ta gerekirse: `sudo apt install portaudio19-dev` sonra `pip install PyAudio`.

## Test noktası (ADIM 1)

Aşağıdakiler tamamsa ADIM 1 başarılıdır; onayınızdan sonra ADIM 2'ye geçilir:

- [ ] `venv` aktif
- [ ] `pip install -r requirements.txt` hatasız (veya PyAudio ayrı kuruldu)
- [ ] `.env` oluşturuldu ve `GEMINI_API_KEY` dolduruldu
