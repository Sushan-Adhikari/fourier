<img src="web/logo.svg" width="56" alt="">

# Fourier

A drawing, a sound and a picture are each a recipe of waves. Here you can change the recipe.

**[Open it](https://sushan-adhikari.github.io/fourier/)**

![A line of mountains drawn by turning circles, with a bar for each circle](screenshot.png)

- **Line**: draw something, and turning circles draw it again. Every bar is one circle. Press it to take the circle out.
- **Sound**: draw one wave or pull the overtones, then press a note to hear it.
- **[Idea](https://sushan-adhikari.github.io/fourier/#idea)**: why it works, with small experiments: finding one wave in a mix, corners, and the fast way.
- **Picture**: the right side shows the strength of all 65,536 waves in the picture on the left. Two dots make the stripes. Rub them out, and the stripes are gone. You can open your own picture, which stays in your browser.

![A picture with stripes, and its waves with two bright dots](picture.png)

## How it works

One function does all three: the fast Fourier transform in [`web/fourier.js`](web/fourier.js), about 25 lines without a library.

| | Goes in | Comes out |
|---|---|---|
| Line | 512 points along the line, each as one complex number x + iy | Size, start and speed of 512 circles |
| Sound | 1,024 heights of one period | Strength and shift of 16 overtones, which the browser plays |
| Picture | 256 by 256 brightness values | 65,536 striped patterns. Rows are transformed first, then columns |

Three things to try:

- A smooth line needs few circles, and corners need many.
- A square wave has only the odd overtones. The small ripples near its jumps do not go away with more waves, they only get narrower.
- About 2% of the waves are enough to recognise a picture. JPEG uses a close relative of this idea.

A picture is made of real numbers, so its waves come in pairs that run in opposite directions. When you rub out one, the page takes out its partner too.

## Run it and test it

There is nothing to install or build.

```sh
git clone https://github.com/Sushan-Adhikari/fourier.git
cd fourier
make serve    # http://localhost:8032
make test     # Node 20 or newer
```

The tests compare the fast transform with its definition, in one and two dimensions, and check the way back, the known overtones of a square wave, and that rubbing out two dots removes stripes.

## Limits

Pictures are cut to a square of 256 by 256 and shown in grey. A sound here repeats the same wave, so it has no attack and no fading like a real instrument.

I first met image compression with the Fourier transform in 2024, through [a notebook by Raoof Naushad](https://github.com/raoofnaushad/Fourier-Transformation-for-Image-Processing). This project was written new in December 2026 and uses none of its code.

[MIT](LICENSE)
