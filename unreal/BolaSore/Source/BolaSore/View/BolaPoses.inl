// Diterjemahkan dari src/view/poses.ts dan dicocokkan oleh unreal/tests.
static FPose idle(double t, bool ready = false)
{
	FPose p = basePose(); const double b = std::sin(t * 2.2); p.hx = std::sin(t * .9) * .022; p.hrz = std::sin(t * .9) * .05; p.srz = -std::sin(t * .9) * .05; p.hy = .765 + b * .008; p.srx = .07 + b * .015; p.ly = -.40; p.ry = -.40; p.lz = .10; p.rz = .10; p.nry = std::sin(t * .6) * .18;
	if (ready) { p.hy = .68 + std::sin(t * 7) * .012; p.hrx = .22; p.srx = .16; p.nrx = -.28; p.flx = .19; p.frx = -.19; p.lx = .22; p.rx = -.22; p.ly = -.27 + b * .02; p.ry = -.27 - b * .02; p.lz = .20; p.rz = .20; } return p;
}
static FPose run(double ph, double v, double turn, bool sprint)
{
	FPose p = basePose(); const double k = cl(v / 7), A = mix(.10, .43, k), H = mix(.05, .36, k * k * .7 + k * .3), a = ph, b = ph + kPi;
	const auto foot = [&](double q) { return FFoot{ A * std::sin(q) - .04 * k, .075 + H * std::pow(std::fmax(0, std::cos(q + .75)), 1.3) + .10 * k * std::fmax(0, std::sin(q)) * std::fmax(0, std::cos(q)), 1.15 * k * std::fmax(0, -std::sin(q - .35)) - .35 * k * std::fmax(0, std::sin(q)) }; }; const auto L = foot(a), R = foot(b);
	p.flx = .075; p.fly = L.y; p.flz = L.z; p.fpl = L.p; p.frx = -.075; p.fry = R.y; p.frz = R.z; p.fpr = R.p; p.hy = .765 - .035 * k + .045 * k * std::cos(2 * ph + .5); p.hrx = .10 * k; p.hry = -.20 * k * std::sin(a); p.srx = mix(.05, sprint ? .30 : .17, k); p.sry = .26 * k * std::sin(a); p.nrx = -.24 * k; p.nry = -.12 * k * std::sin(a); p.hrz = -turn * .16 * k; p.srz = -turn * .12 * k;
	const auto arm = [&](double q, double s) { return FFoot{ s * mix(.09, .13 - .10 * std::fmax(0, std::sin(q)), k), mix(-.41, -.27 + .16 * std::fmax(0, std::sin(q)), k), mix(.05, .06 + .29 * std::sin(q), k) }; }; const auto l = arm(b, 1), r = arm(a, -1); p.lx = l.z; p.ly = l.y; p.lz = l.p; p.rx = r.z; p.ry = r.y; p.rz = r.p; p.el = .15 * k; p.er = .15 * k; return p;
}
static FPose alert(double t)
{	FPose p = basePose(); const double s = std::sin(t * 5.2), u = std::abs(s); p.hx = s * .03; p.hy = .725 + u * .018; p.hrx = .14; p.srx = .16; p.nrx = -.18; p.hrz = s * .04; p.srz = -s * .05; p.flx = .15; p.frx = -.15; p.flz = .05; p.frz = -.05; p.fpl = .35 * std::fmax(0, -s); p.fpr = .35 * std::fmax(0, s); p.fly = .075 + .03 * std::fmax(0, -s); p.fry = .075 + .03 * std::fmax(0, s); p.lx = .19; p.rx = -.19; p.ly = -.29 + s * .02; p.ry = -.29 - s * .02; p.lz = .15; p.rz = .13; p.el = .15; p.er = .15; return p;
}
static FPose kick(double w, double s, double big)
{
	FPose p = basePose(); const double W = ease(cl(w)), K = cl(s); const auto q = K < .28 ? ease(K / .28) : 1, f = K < .28 ? 0 : ease(cl((K - .28) / .5)), out = ease(cl((K - .72) / .28));
	const auto z = mix(mix(-.12 - .34 * W * (.6 + big * .5), .34, q), .56, f), y = mix(mix(.10 + .30 * W * (.5 + big * .6), .085, q), .22 + .24 * big, f);
	p.hy = .715 - .03 * W * big; p.hx = .03; p.hz = .03; p.hrx = mix(-.10 * W, .08, q); p.hry = mix(-.50 * W, .55, q) * (.6 + .4 * big); p.srx = mix(-.16 * W * big, .28 - .30 * f * big, q); p.sry = mix(.35 * W, -.45, q); p.srz = .14 * W; p.nrx = .18 - .10 * f; p.nry = mix(.25 * W, -.15, q); p.flx = .13; p.flz = .10; p.fly = .075; p.frx = mix(-.10, .02, q); p.fry = y; p.frz = z; p.fpr = mix(.9 * W, .55, q) - .2 * f; p.lx = mix(.26, .40, W); p.ly = mix(-.24, -.02, W * (1 - .4 * f)); p.lz = mix(.10, .16, W) - .30 * q; p.rx = mix(-.22, -.40, W); p.ry = mix(-.24, -.06, W); p.rz = -.18 * W + .26 * q;
	if (out > 0) { const auto i = idle(0); p = mixPose(p, i, out); } return p;
}
static FPose charge(double t, double c)
{	FPose p = kick(1, 0, .55 + c * .5); const double j = std::sin(t * 38) * .006 * c; p.hx += j; p.hy -= .03 * c; p.srx -= .06 * c; p.ly += j * 2; return p;
}
static FPose lunge(double t)
{	FPose p = basePose(); const double k = ease(cl(t * 2.4)); p.hy = .77 - .16 * k; p.hrx = .18; p.srx = .20; p.frx = -.05; p.frz = .12 + .42 * k; p.fry = .09; p.fpr = -.35 * k; p.flz = -.30 * k; p.flx = .13; p.fpl = .7 * k; p.lx = .30; p.ly = -.18; p.lz = .16; p.rx = -.26; p.ry = -.22; p.rz = -.18; p.nrx = .05; return p;
}
static FPose slide(double t)
{	FPose p = basePose(); const double k = ease(cl(t * 4)); p.oy = -.31 * k; p.tx = -.98 * k; p.hrx = .25 * k; p.srx = .42 * k; p.nrx = .38 * k; p.frx = -.05; p.fry = .10 + .02; p.frz = .22 * k; p.fpr = -.35; p.flx = .17; p.fly = .34 * k + .075; p.flz = .02; p.fpl = .2; p.rx = -.28; p.ry = -.20; p.rz = -.30 * k; p.lx = .30; p.ly = .10 * k - .2; p.lz = .1; return p;
}
static FPose stumble(double t)
{	FPose p = basePose(); const double w = std::sin(t * 22) * cl(1 - t); p.hy = .70; p.hrx = .22 + w * .08; p.srx = .32; p.srz = w * .3; p.hrz = w * .16; p.flz = .16; p.frz = -.20; p.fpr = .6; p.lx = .36; p.ly = -.10 + w * .16; p.lz = .12; p.rx = -.36; p.ry = -.10 - w * .16; p.rz = .12; p.nrx = -.05; return p;
}
static FPose fall(double t)
{	FPose p = basePose(); const double k = ease(cl(t * 4)), up = ease(cl((t - .55) * 3.2)), q = k * (1 - up); p.oy = -.62 * q; p.tx = -1.32 * q; p.hy = .76; p.srx = .30 * q; p.nrx = .50 * q; p.flz = .20 * q; p.fly = .075 + .18 * q; p.frz = .05; p.fry = .075 + .04 * q; p.lx = .30; p.ly = -.16; p.lz = -.18 * q; p.rx = -.30; p.ry = -.16; p.rz = -.18 * q; return p;
}
static FPose dive(double t, double side, double high, bool down)
{
	FPose p = basePose(); const double k = down ? 1 : ease(cl(t * 5.2)), air = down ? 0 : std::sin(cl(t * 2.1) * kPi); const auto lift = air * (.10 + .26 * high);
	p.tz = -side * 1.38 * k; p.oy = .10 * k + lift; p.ox = side * .30 * k; p.hy = .74; p.srz = -side * .12 * k; p.nrz = side * .30 * k; p.nrx = -.10; p.srx = .04;
	{ if (side > 0) { p.lx = side * .10; p.ly = .40; p.lz = .14; p.rx = .16; p.ry = .37; p.rz = .18; } else { p.rx = side * .10; p.ry = .40; p.rz = .14; p.lx = -.16; p.ly = .37; p.lz = .18; } }
	const auto bend = .20 * k; { if (side > 0) { p.flx = .06; p.fly = .10 + .06 * k; p.frx = -.14; p.fry = .075 + bend; p.frz = .10 * k; p.fpl = .8 * k; p.fpr = .6 * k; } else { p.frx = -.06; p.fry = .10 + .06 * k; p.flx = .14; p.fly = .075 + bend; p.flz = .10 * k; p.fpl = .6 * k; p.fpr = .8 * k; } } return p;
}
static FPose wall(double t)
{	FPose p = basePose(); const double k = ease(cl(t * 7)), b = std::sin(t * 40) * .004; p.hy = .77 - .10 * k + b; p.hrx = .10; p.srx = -.04; p.flx = .30 * k + .08; p.frx = -.30 * k - .08; p.lx = .40; p.ly = .16 * k; p.lz = .14; p.rx = -.40; p.ry = .16 * k; p.rz = .14; p.nrx = -.05; return p;
}
static FPose hold(double t, double v, double ph)
{	FPose p = v > .4 ? run(ph, v, 0, false) : idle(t); p.lx = -.08; p.ly = -.22; p.lz = .27; p.rx = .08; p.ry = -.22; p.rz = .27; p.el = .5; p.er = .5; return p;
}
static FPose cheer(double t, double kind)
{
	FPose p = basePose(); const auto j = std::fmax(0, std::sin(t * 7.2 + kind)), s = std::sin(t * 7.2 + kind);
	if (static_cast<int>(kind) % 3 == 0) { p.oy = j * .24; p.hy = .75 - (1 - j) * .05; p.lx = .20; p.ly = .40; p.lz = .06; p.rx = -.20; p.ry = .40; p.rz = .06; p.flz = -.12 * j; p.fly = .075 + .14 * j; p.fpl = .7 * j; p.fry = .075 + .06 * j; p.fpr = .5 * j; p.nrx = -.22;} 
	else if (static_cast<int>(kind) % 3 == 1) { p.lx = .42; p.ly = .10 + s * .06; p.lz = .02; p.rx = -.42; p.ry = .10 - s * .06; p.rz = .02; p.srz = s * .16; p.hrz = -s * .12; p.hy = .73; p.hrx = .1; p.flz = .12 * s; p.frz = -.12 * s; p.nrx = -.12;} 
	else { p.oy = j * .10; p.rx = -.10; p.ry = .44; p.rz = .12 + s * .06; p.lx = .16; p.ly = -.18; p.lz = .12; p.sry = s * .2; p.hy = .74; p.nrx = -.15; } return p;
}
static FPose mourn(double t)
{	FPose p = basePose(); p.hy = .72; p.hrx = .30; p.srx = .42; p.nrx = .40; p.lx = .02; p.ly = -.34; p.lz = .22; p.rx = -.02; p.ry = -.34; p.rz = .22; p.flx = .15; p.frx = -.15; p.srz = std::sin(t * 2) * .03; return p;
}
static FPose block(double t)
{	FPose p = basePose(); const double k = ease(cl(t * 9)); p.hy = .775 - .15 * k; p.hrx = .12 * k; p.srx = .16 * k; p.flx = .10 + .22 * k; p.frx = -.10 - .22 * k; p.flz = .06 * k; p.frz = .04; p.lx = .17; p.ly = -.33; p.lz = -.15 * k; p.rx = -.17; p.ry = -.33; p.rz = -.15 * k; p.nrx = -.10; return p;
}
