"""Train Emberfall's tiny conditional flow generator entirely on synthetic dynamics.

Run using the training image. The output is a dependency-free, browser-sized
neural field for the sound and animation engines. Each 12s phrase describes
wind, source intensity, movement, and fine detail at 2 Hz. No recordings.
"""
import base64
import json
import sys
import numpy as np

rng = np.random.default_rng(571934)
N, C, K, H = 24, 4, 4, 96
# Four regimes: convection, precipitation, swell, still air. Chance of a
# localized burst, decay time, coupling from wind, and size of the burst.
events = np.array([[.14, 2., .64, 1.4], [.05, 6., .82, .9], [.09, 3., .64, .65], [.04, 5., .24, .6]])
data_dim = N*C


def dataset(n):
    mode = rng.integers(K, size=(n, 1))
    chance, decay, coupling, magnitude = events[mode[:, 0]].T[:, :, None]
    drivers = np.zeros((n, C))
    gust = np.zeros((n, 1))
    phase = rng.uniform(0, 6.28, (n, 1))
    freq = rng.uniform(.29, .71, (n, 1))
    samples = []
    for step in range(36 + N):
        # Turbulent impulses with asymmetrical attack and exponential release.
        hit = rng.uniform(size=gust.shape) < chance
        gust *= np.exp(-1 / decay)
        gust += (hit * rng.exponential(1, gust.shape) - chance) * magnitude
        drivers = drivers * [.94, .76, .86, .62] + rng.normal(size=drivers.shape) * [.33, .5, .42, .75]
        phase += freq * (.75 + .12 * drivers[:, :1])
        air, source, motion, fine = np.split(drivers, C, 1)
        swell = (mode == 2) * np.sin(phase) * 1.35
        w = air + .32 * gust
        heat = source * .74 + coupling * air + .73 * np.tanh(gust) + swell
        activity = motion * .74 + .34 * np.abs(heat) - .25 + .37 * w + .42 * gust + .55 * swell
        detail = fine * .77 + .39 * activity + .27 * np.maximum(0, heat) - .12 + .38 * gust
        if step >= 36:
            samples.append(np.column_stack((w, heat, activity, detail)))
    targets = np.concatenate(samples, 1).astype('f')
    return targets, np.eye(K, dtype='f')[mode[:, 0]]


def train():
    targets, condition = dataset(32768)
    widths = (data_dim+K+3, H, H, data_dim)
    weights = []
    for a, b in zip(widths[:-1], widths[1:]):
        weights.extend([rng.normal(scale=(1/a)**.5, size=(a,b)).astype('f'), np.zeros(b,'f')])
    m, v = ([np.zeros_like(p) for p in weights] for _ in range(2))
    batch = 160
    iterations = 12000
    for step in range(1, iterations+1):
        idx = rng.integers(len(targets), size=batch)
        x1, c = targets[idx], condition[idx]
        x0 = rng.normal(size=x1.shape).astype('f')
        t = rng.uniform(size=(batch,1)).astype('f')
        xt = x0*(1-t) + x1*t
        inputs = np.concatenate((xt, c*2., 2*t-1, np.cos(t*3.14), np.sin(t*3.14)), 1)
        # Conditional flow matching with two tanh hidden layers.
        a = np.tanh(inputs @ weights[0] + weights[1])
        b = np.tanh(a @ weights[2] + weights[3])
        error = b @ weights[4] + weights[5] - (x1-x0)
        db = (error @ weights[4].T) * (1-b*b)
        da = (db @ weights[2].T) * (1-a*a)
        grads = [inputs.T @ da, da.sum(0), a.T @ db, db.sum(0), b.T @ error, error.sum(0)]
        lr = .0017*(.14+.86*(1-step/iterations))
        for i, g in enumerate(grads):
            m[i] *= .9
            m[i] += .1*g
            v[i] *= .999
            v[i] += .001*g*g
            weights[i] -= lr*np.sqrt(1-.999**step)/(1-.9**step)*m[i]/(np.sqrt(v[i])+1e-6)
        if step % 1000 == 0:
            print(step, float(np.mean(error**2)))
    # Separate signed-int8 quantization scales for every output neuron.
    trained = []
    for w, b in zip(weights[::2],weights[1::2]):
        scale = np.max(abs(w),0)/127
        packed = np.round(w.T/scale[:,None]).astype('i1')
        trained.append({'w':base64.b64encode(packed.tobytes()).decode('ascii'), 's':[float('%.7g'%x) for x in scale],
                        'b':[float('%.7g'%x) for x in b]})
    with open(sys.argv[1],'w') as out:
        json.dump(trained,out,separators=(',',':'))
        out.write('\n')


if __name__ == '__main__':
    train()
