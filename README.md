# Vowel Atlas

Vowel Atlas shows where your vowels sit on a vowel chart, live, as you speak.
It places them among the reference vowels of French, American English, and Japanese, so that you can compare the vowel spaces of the three languages with your own voice.
A game mode asks you to reach target vowels and hold them.

It runs in a web browser, with nothing to install: <https://marcevrard.github.io/vowel-atlas/>.

## Using it

1. Open the page in a recent browser (Chrome, Firefox, Edge, or Safari), on a computer with a microphone.
   A headset microphone works best in a noisy room.
   The welcome page offers the interface language and two large buttons, one for the spectrum and one for the vowel chart.

2. Select "Turn on the microphone".
   The browser asks for permission to use it.

3. Stay quiet for two seconds while the page measures the noise in the room.
   The Spectrum tab then shows the spectrum of your voice, with the formants marked, without any calibration.

4. The Vowel chart tab first shows a calibration screen.
   Choose the vowels for calibration and the number of voices, select "Start", then hold the three corner vowels of the language, such as *i*, *a*, and *u*, until each bar fills.
   This calibration adapts the chart to your voice.

5. Explore the chart, switch to the vowels of another language, or start a 60-second round.
   Higher levels add vowels and shrink the targets.

The interface language is chosen on the welcome page, which the "Home" button at the top right reopens.
Until calibration starts, the language also sets the vowels to calibrate.
The Settings button holds the placement of the targets, the normalized chart, the frequency scale, and more.
An "i" button next to each setting explains it.

Add `?lang=fr` to the address for a French interface.

## Privacy

The sound is analyzed in your browser.
It is neither recorded nor sent anywhere, and the page loads nothing from other sites.

When you give a voice a name, its calibration is saved in your browser, on that computer only, so that the next session can reuse it.
A calibration holds the name and a few numbers per language, and no sound.
On the calibration screen, "Forget saved voices" removes them all, and "Export saved voices" downloads them as files.

## How it works

The page measures the formants by linear prediction with Burg's method, following the steps that Praat documents for "To Formant (burg)".
It measures the pitch with YIN (de Cheveigné and Kawahara, 2002), to tell voiced sounds from noise.
Calibration fits each reference set onto your three corner vowels, with one scale and one offset per formant in Bark.

Reference vowels, women's averages:

- American English: Peterson and Barney (1952), from Praat's built-in copy of their measurements.

- French: Gendrot and Adda-Decker ([Interspeech 2005](https://www.isca-archive.org/interspeech_2005/gendrot05_interspeech.html)), Table 3, after Calliope (1989).

- Japanese: Kasuya, Suzuki, and Kido (1968), as reported in Table I of Maebayashi, Takiguchi, and Takada ([2019](https://www.med.kobe-u.ac.jp/journal/contents/65/E59.pdf)).

## Limits

- The harmonics of a high voice are far apart, so the first formant is less accurate.
  The page suggests a lower note above 300 Hz.

- Noise makes low voices harder to measure.
  A microphone close to the mouth helps.

- F1 and F2 do not show lip rounding directly: two mouth shapes can put the dot in the same place.

- On synthetic vowels, the formants differ from Praat's by less than 1%.
  They have not yet been compared with Praat on recordings of real voices.

## About this repository

This repository holds only the published page.
It is built from the paul-voice project, which also holds a desktop version in Python and a noise-vocoded speech activity.
Changes made here are replaced at the next deployment.


## License

Copyright © 2026 Marc Evrard.

This work is licensed under the [Creative Commons Attribution-ShareAlike 4.0 International License](https://creativecommons.org/licenses/by-sa/4.0/) (CC BY-SA 4.0).
The full text is in [`LICENSE`](LICENSE).
The page uses Latin Modern Sans, which is not covered by it: the font is under the GUST Font License, included in `fonts/`.
The logos of Université Paris-Saclay, CNRS, and LISN, in `static/logos/`, belong to these institutions and are not covered by it either.
