/* DUMBBEL.fit design system — vendored from Claude Design export (components only). */

(() => {

const __ds_ns = (window.DUMBBELFitDesignSystem_f5dbb7 = window.DUMBBELFitDesignSystem_f5dbb7 || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// components/core/Avatar.jsx
try { (() => {
function initials(n) {
  return (n || '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}
function Avatar({
  name,
  src,
  size = 36,
  status,
  square = false,
  style
}) {
  const st = {
    online: 'var(--green-600)',
    away: 'var(--amber-600)',
    offline: 'var(--grey-400)',
    accent: 'var(--ember-500)'
  }[status];
  // A photo that fails to load (deleted / lost file) falls back to initials instead of a broken image.
  const [broken, setBroken] = React.useState(false);
  React.useEffect(() => { setBroken(false); }, [src]);
  return /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'relative',
      display: 'inline-flex',
      flex: 'none',
      width: size,
      height: size,
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: '100%',
      height: '100%',
      borderRadius: square ? Math.round(size * 0.28) : '50%',
      overflow: 'hidden',
      background: 'var(--grey-100)',
      color: 'var(--grey-700)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      font: '600 ' + Math.round(size * 0.36) + 'px/1 var(--font-sans)',
      letterSpacing: '-0.01em'
    }
  }, src && !broken ? /*#__PURE__*/React.createElement("img", {
    src: src,
    alt: name || '',
    onError: () => setBroken(true),
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover'
    }
  }) : initials(name)), st ? /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      width: Math.max(8, size * 0.26),
      height: Math.max(8, size * 0.26),
      borderRadius: '50%',
      background: st,
      boxShadow: '0 0 0 2px var(--white)'
    }
  }) : null);
}
Object.assign(__ds_scope, { Avatar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Avatar.jsx", error: String((e && e.message) || e) }); }

// components/core/Badge.jsx
try { (() => {
const T = {
  neutral: ['var(--grey-100)', 'var(--grey-700)'],
  success: ['var(--green-50)', 'var(--green-700)'],
  warning: ['var(--amber-50)', 'var(--amber-700)'],
  danger: ['var(--red-50)', 'var(--red-700)'],
  info: ['var(--blue-50)', 'var(--blue-600)'],
  accent: ['var(--ember-50)', 'var(--ember-700)'],
  inverse: ['var(--grey-900)', 'var(--white)'],
  outline: ['transparent', 'var(--grey-700)']
};
const DOT = {
  neutral: 'var(--grey-400)',
  success: 'var(--green-600)',
  warning: 'var(--amber-600)',
  danger: 'var(--red-600)',
  info: 'var(--blue-600)',
  accent: 'var(--ember-500)',
  inverse: 'var(--white)',
  outline: 'var(--grey-500)'
};
function Badge({
  tone = 'neutral',
  dot = false,
  size = 'md',
  children,
  style
}) {
  const t = T[tone] || T.neutral;
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      height: size === 'sm' ? 20 : 24,
      padding: size === 'sm' ? '0 7px' : '0 9px',
      borderRadius: 'var(--badge-r, var(--radius-pill))',
      background: t[0],
      color: t[1],
      border: tone === 'outline' ? '1px solid var(--grey-300)' : 'none',
      font: '500 ' + (size === 'sm' ? 11 : 12) + 'px/1 var(--font-sans)',
      whiteSpace: 'nowrap',
      ...style
    }
  }, dot ? /*#__PURE__*/React.createElement("span", {
    style: {
      width: 6,
      height: 6,
      borderRadius: '50%',
      background: DOT[tone]
    }
  }) : null, children);
}
Object.assign(__ds_scope, { Badge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Badge.jsx", error: String((e && e.message) || e) }); }

// components/core/Card.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const V = {
  default: {
    bg: 'var(--surface-card)',
    bd: '1px solid var(--border-default)',
    fg: 'var(--text-primary)'
  },
  subtle: {
    bg: 'var(--grey-50)',
    bd: '1px solid transparent',
    fg: 'var(--text-primary)'
  },
  inverse: {
    bg: 'var(--grey-950)',
    bd: '1px solid var(--grey-950)',
    fg: 'var(--white)'
  },
  ghost: {
    bg: 'transparent',
    bd: '1px dashed var(--grey-300)',
    fg: 'var(--text-primary)'
  }
};
function Card({
  variant = 'default',
  padding = 20,
  radius = 'var(--radius-lg)',
  interactive = false,
  onClick,
  children,
  style,
  ...rest
}) {
  const [h, setH] = React.useState(false);
  const v = V[variant] || V.default;
  return /*#__PURE__*/React.createElement("div", _extends({
    onClick: onClick,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false)
  }, rest, {
    style: {
      background: v.bg,
      backdropFilter: 'var(--glass-blur, none)',
      WebkitBackdropFilter: 'var(--glass-blur, none)',
      color: v.fg,
      border: v.bd,
      borderColor: interactive && h && variant === 'default' ? 'var(--grey-300)' : undefined,
      borderRadius: radius,
      padding,
      cursor: interactive ? 'pointer' : undefined,
      transition: 'border-color var(--dur-fast) var(--ease-out),transform var(--dur-base) var(--ease-out)',
      ...style
    }
  }), children);
}
Object.assign(__ds_scope, { Card });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Card.jsx", error: String((e && e.message) || e) }); }

// components/core/Divider.jsx
try { (() => {
function Divider({
  vertical = false,
  label,
  inset = 0,
  style
}) {
  if (vertical) return /*#__PURE__*/React.createElement("span", {
    style: {
      width: 1,
      alignSelf: 'stretch',
      background: 'var(--border-default)',
      ...style
    }
  });
  if (label) return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      color: 'var(--text-tertiary)',
      font: 'var(--type-caption)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      height: 1,
      background: 'var(--border-default)'
    }
  }), label, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      height: 1,
      background: 'var(--border-default)'
    }
  }));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      height: 1,
      background: 'var(--border-default)',
      marginLeft: inset,
      ...style
    }
  });
}
Object.assign(__ds_scope, { Divider });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Divider.jsx", error: String((e && e.message) || e) }); }

// components/core/Icon.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const ICON_BASE = (window.__DBF_ICON_BASE || '/icons/');
/** Lucide icon rendered as a CSS mask so it inherits colour. */
function Icon({
  name,
  size = 18,
  color = 'currentColor',
  style,
  title,
  ...rest
}) {
  const url = 'url(' + ICON_BASE + name + '.svg)';
  return /*#__PURE__*/React.createElement("span", _extends({
    role: title ? 'img' : undefined,
    "aria-label": title,
    "aria-hidden": title ? undefined : true
  }, rest, {
    style: {
      display: 'inline-block',
      flex: 'none',
      width: size,
      height: size,
      backgroundColor: color,
      WebkitMaskImage: url,
      maskImage: url,
      WebkitMaskSize: 'contain',
      maskSize: 'contain',
      WebkitMaskRepeat: 'no-repeat',
      maskRepeat: 'no-repeat',
      WebkitMaskPosition: 'center',
      maskPosition: 'center',
      ...style
    }
  }));
}
Object.assign(__ds_scope, { Icon });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Icon.jsx", error: String((e && e.message) || e) }); }

// components/core/Button.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const SIZES = {
  sm: {
    h: 32,
    px: 12,
    fs: 13,
    ic: 15,
    gap: 6
  },
  md: {
    h: 40,
    px: 16,
    fs: 14,
    ic: 16,
    gap: 8
  },
  lg: {
    h: 48,
    px: 22,
    fs: 15,
    ic: 18,
    gap: 8
  },
  xl: {
    h: 56,
    px: 30,
    fs: 17,
    ic: 20,
    gap: 10
  }
};
const VARIANTS = {
  primary: {
    bg: 'var(--btn-primary, var(--grey-900))',
    bgH: 'var(--btn-primary-h, var(--black))',
    fg: 'var(--white)'
  },
  secondary: {
    bg: 'var(--btn-secondary, var(--grey-100))',
    bgH: 'var(--btn-secondary-h, var(--grey-200))',
    fg: 'var(--btn-secondary-fg, var(--grey-900))'
  },
  outline: {
    bg: 'var(--white)',
    bgH: 'var(--grey-50)',
    fg: 'var(--btn-outline-fg, var(--grey-900))',
    bd: 'var(--grey-300)'
  },
  ghost: {
    bg: 'transparent',
    bgH: 'var(--grey-100)',
    fg: 'var(--btn-ghost-fg, var(--grey-900))'
  },
  accent: {
    bg: 'var(--ember-500)',
    bgH: 'var(--ember-600)',
    fg: 'var(--white)'
  },
  danger: {
    bg: 'var(--red-600)',
    bgH: 'var(--red-700)',
    fg: 'var(--white)'
  },
  'danger-ghost': {
    bg: 'transparent',
    bgH: 'var(--red-50, #fef2f2)',
    fg: 'var(--red-600)'
  },
  inverse: {
    bg: 'var(--white)',
    bgH: 'var(--grey-100)',
    fg: 'var(--grey-900)'
  },
  'inverse-outline': {
    bg: 'transparent',
    bgH: 'rgba(255,255,255,.08)',
    fg: 'var(--white)',
    bd: 'rgba(255,255,255,.32)'
  },
  link: {
    bg: 'transparent',
    bgH: 'transparent',
    fg: 'var(--grey-900)',
    link: true
  }
};
function Button({
  variant = 'primary',
  size = 'md',
  shape = 'rounded',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  fullWidth = false,
  children,
  style,
  onClick,
  type = 'button',
  ...rest
}) {
  const [h, setH] = React.useState(false);
  const [p, setP] = React.useState(false);
  const s = SIZES[size] || SIZES.md;
  const v = VARIANTS[variant] || VARIANTS.primary;
  const off = disabled || loading;
  return /*#__PURE__*/React.createElement("button", _extends({
    type: type,
    disabled: off,
    onClick: off ? undefined : onClick,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => {
      setH(false);
      setP(false);
    },
    onMouseDown: () => setP(true),
    onMouseUp: () => setP(false)
  }, rest, {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: s.gap,
      height: v.link ? 'auto' : s.h,
      padding: v.link ? 0 : '0 ' + s.px + 'px',
      width: fullWidth ? '100%' : undefined,
      font: '500 ' + s.fs + 'px/1 var(--font-sans)',
      letterSpacing: '-0.01em',
      whiteSpace: 'nowrap',
      background: h && !off ? v.bgH : v.bg,
      color: v.fg,
      border: v.bd ? '1px solid ' + v.bd : '1px solid transparent',
      borderRadius: shape === 'pill' ? 'var(--btn-pill, var(--radius-pill))' : 'var(--ctl-r, 10px)',
      cursor: off ? 'default' : 'pointer',
      opacity: disabled ? 0.4 : 1,
      textDecoration: v.link && h ? 'underline' : 'none',
      textUnderlineOffset: 3,
      transform: p && !off && !v.link ? 'scale(0.98)' : 'none',
      transition: 'background var(--dur-fast) var(--ease-out),transform var(--dur-fast) var(--ease-out)',
      ...style
    }
  }), loading ? /*#__PURE__*/React.createElement("span", {
    style: {
      width: s.ic,
      height: s.ic,
      borderRadius: '50%',
      border: '2px solid currentColor',
      borderRightColor: 'transparent',
      animation: 'dbf-spin .7s linear infinite',
      opacity: .8
    }
  }) : icon ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: s.ic
  }) : null, children, iconRight && !loading ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: iconRight,
    size: s.ic
  }) : null);
}
Object.assign(__ds_scope, { Button });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Button.jsx", error: String((e && e.message) || e) }); }

// components/core/Checkbox.jsx
try { (() => {
function Checkbox({
  checked = false,
  indeterminate = false,
  onChange,
  label,
  disabled = false,
  radio = false,
  style
}) {
  const on = checked || indeterminate;
  return /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 10,
      cursor: disabled ? 'default' : 'pointer',
      opacity: disabled ? .4 : 1,
      font: '400 14px/1.3 var(--font-sans)',
      color: 'var(--text-primary)',
      ...style
    },
    onClick: e => {
      e.preventDefault();
      !disabled && onChange && onChange(!checked);
    }
  }, /*#__PURE__*/React.createElement("span", {
    role: radio ? 'radio' : 'checkbox',
    "aria-checked": indeterminate ? 'mixed' : checked,
    style: {
      width: 18,
      height: 18,
      flex: 'none',
      borderRadius: radio ? '50%' : 5,
      border: on ? 'none' : '1.5px solid var(--grey-300)',
      background: on ? 'var(--grey-900)' : 'var(--white)',
      color: 'var(--white)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transition: 'background var(--dur-fast) var(--ease-out)'
    }
  }, radio && on ? /*#__PURE__*/React.createElement("span", {
    style: {
      width: 7,
      height: 7,
      borderRadius: '50%',
      background: 'var(--white)'
    }
  }) : indeterminate ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "minus",
    size: 12
  }) : checked ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "check",
    size: 12
  }) : null), label);
}
Object.assign(__ds_scope, { Checkbox });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Checkbox.jsx", error: String((e && e.message) || e) }); }

// components/core/IconButton.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const SZ = {
  sm: {
    b: 32,
    i: 16
  },
  md: {
    b: 40,
    i: 18
  },
  lg: {
    b: 44,
    i: 20
  }
};
const V = {
  ghost: ['transparent', 'var(--grey-100)', 'var(--grey-900)', null],
  secondary: ['var(--grey-100)', 'var(--grey-200)', 'var(--grey-900)', null],
  outline: ['var(--white)', 'var(--grey-50)', 'var(--grey-900)', 'var(--grey-200)'],
  primary: ['var(--grey-900)', 'var(--black)', 'var(--white)', null],
  inverse: ['rgba(255,255,255,.1)', 'rgba(255,255,255,.18)', 'var(--white)', null]
};
function IconButton({
  icon,
  label,
  size = 'md',
  variant = 'ghost',
  round = false,
  badge = false,
  disabled = false,
  onClick,
  style,
  ...rest
}) {
  const [h, setH] = React.useState(false);
  const s = SZ[size] || SZ.md;
  const v = V[variant] || V.ghost;
  return /*#__PURE__*/React.createElement("button", _extends({
    type: "button",
    "aria-label": label,
    title: label,
    disabled: disabled,
    onClick: onClick,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false)
  }, rest, {
    style: {
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: s.b,
      height: s.b,
      flex: 'none',
      padding: 0,
      borderRadius: round ? '50%' : 'var(--ctl-r, 10px)',
      background: h && !disabled ? v[1] : v[0],
      color: v[2],
      border: v[3] ? '1px solid ' + v[3] : '1px solid transparent',
      cursor: disabled ? 'default' : 'pointer',
      opacity: disabled ? .4 : 1,
      transition: 'background var(--dur-fast) var(--ease-out)',
      ...style
    }
  }), /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: s.i
  }), badge ? /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 7,
      height: 7,
      borderRadius: '50%',
      background: 'var(--ember-500)',
      boxShadow: '0 0 0 2px var(--white)'
    }
  }) : null);
}
Object.assign(__ds_scope, { IconButton });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/IconButton.jsx", error: String((e && e.message) || e) }); }

// components/core/SegmentedControl.jsx
try { (() => {
function SegmentedControl({
  options = [],
  value,
  onChange,
  size = 'md',
  fullWidth = false,
  style
}) {
  const h = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  return /*#__PURE__*/React.createElement("div", {
    role: "radiogroup",
    style: {
      display: fullWidth ? 'flex' : 'inline-flex',
      padding: 3,
      gap: 2,
      background: 'var(--seg-bg, var(--grey-100))',
      borderRadius: 'var(--ctl-r, 10px)',
      ...style
    }
  }, options.map(o => {
    const opt = typeof o === 'string' ? {
      value: o,
      label: o
    } : o;
    const a = opt.value === value;
    return /*#__PURE__*/React.createElement("button", {
      key: opt.value,
      role: "radio",
      "aria-checked": a,
      onClick: () => onChange && onChange(opt.value),
      style: {
        flex: fullWidth ? 1 : 'none',
        height: h,
        padding: '0 14px',
        border: 'none',
        borderRadius: 'var(--ctl-r-in, 8px)',
        cursor: 'pointer',
        background: a ? 'var(--white)' : 'transparent',
        boxShadow: a ? '0 1px 2px rgba(0,0,0,.08),0 0 0 .5px rgba(0,0,0,.04)' : 'none',
        color: a ? 'var(--grey-900)' : 'var(--grey-600)',
        font: '500 13px/1 var(--font-sans)',
        transition: 'background var(--dur-fast) var(--ease-out)'
      }
    }, opt.label);
  }));
}
Object.assign(__ds_scope, { SegmentedControl });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/SegmentedControl.jsx", error: String((e && e.message) || e) }); }

// components/core/Switch.jsx
try { (() => {
function Switch({
  checked = false,
  onChange,
  label,
  description,
  disabled = false,
  style
}) {
  const sw = /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "switch",
    "aria-checked": checked,
    disabled: disabled,
    onClick: () => onChange && onChange(!checked),
    style: {
      position: 'relative',
      flex: 'none',
      width: 40,
      height: 24,
      borderRadius: 12,
      border: 'none',
      padding: 0,
      cursor: disabled ? 'default' : 'pointer',
      background: checked ? 'var(--switch-on, var(--grey-900))' : 'var(--grey-300)',
      opacity: disabled ? .4 : 1,
      transition: 'background var(--dur-base) var(--ease-out)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 2,
      left: checked ? 18 : 2,
      width: 20,
      height: 20,
      borderRadius: '50%',
      background: 'var(--white)',
      boxShadow: '0 1px 3px rgba(0,0,0,.2)',
      transition: 'left var(--dur-base) var(--ease-out)'
    }
  }));
  if (!label) return sw;
  return /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 16,
      cursor: disabled ? 'default' : 'pointer',
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 14px/1.3 var(--font-sans)',
      color: 'var(--text-primary)'
    }
  }, label), description ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)'
    }
  }, description) : null), sw);
}
Object.assign(__ds_scope, { Switch });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Switch.jsx", error: String((e && e.message) || e) }); }

// components/core/Tabs.jsx
try { (() => {
function Tabs({
  items = [],
  value,
  onChange,
  variant = 'underline',
  style
}) {
  if (variant === 'pill') return /*#__PURE__*/React.createElement("div", {
    role: "tablist",
    style: {
      display: 'inline-flex',
      gap: 4,
      ...style
    }
  }, items.map(it => {
    const a = it.id === value;
    return /*#__PURE__*/React.createElement("button", {
      key: it.id,
      role: "tab",
      "aria-selected": a,
      onClick: () => onChange && onChange(it.id),
      style: {
        height: 32,
        padding: '0 14px',
        borderRadius: 'var(--radius-pill)',
        border: 'none',
        cursor: 'pointer',
        background: a ? 'var(--grey-900)' : 'transparent',
        color: a ? 'var(--white)' : 'var(--grey-600)',
        font: '500 13px/1 var(--font-sans)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6
      }
    }, it.label, it.count != null ? /*#__PURE__*/React.createElement("span", {
      style: {
        opacity: .6
      }
    }, it.count) : null);
  }));
  return /*#__PURE__*/React.createElement("div", {
    role: "tablist",
    className: "dbf-tabs",
    style: {
      display: 'flex',
      gap: 24,
      borderBottom: '1px solid var(--border-default)',
      overflowX: 'auto',
      flexWrap: 'nowrap',
      maxWidth: '100%',
      ...style
    }
  }, items.map(it => {
    const a = it.id === value;
    return /*#__PURE__*/React.createElement("button", {
      key: it.id,
      role: "tab",
      "aria-selected": a,
      onClick: () => onChange && onChange(it.id),
      style: {
        position: 'relative',
        height: 40,
        padding: 0,
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        color: a ? 'var(--grey-900)' : 'var(--grey-500)',
        font: '500 14px/1 var(--font-sans)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        boxShadow: a ? 'inset 0 -2px 0 var(--grey-900)' : 'none',
        marginBottom: 0,
        flex: 'none',
        whiteSpace: 'nowrap'
      }
    }, it.label, it.count != null ? /*#__PURE__*/React.createElement("span", {
      style: {
        font: '500 12px/1 var(--font-sans)',
        color: 'var(--grey-500)'
      }
    }, it.count) : null);
  }));
}
Object.assign(__ds_scope, { Tabs });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Tabs.jsx", error: String((e && e.message) || e) }); }

// components/core/Wordmark.jsx
try { (() => {
/** Typographic wordmark. No logo file has been supplied — this is the brand name set in Geist, not a mark. */
function LogoMark({ size = 28, tone = 'dark', tile = true, style }) {
  const bg = tone === 'light' ? '#fff' : '#0A0A0A';
  const fg = tile ? (tone === 'light' ? '#0A0A0A' : '#fff') : (tone === 'light' ? '#fff' : '#0A0A0A');
  return /*#__PURE__*/React.createElement("svg", { viewBox: "0 0 64 64", width: size, height: size, "aria-hidden": "true", style: { flex: 'none', display: 'block', ...style } },
    tile ? /*#__PURE__*/React.createElement("rect", { width: 64, height: 64, rx: 16, fill: bg }) : null,
    /*#__PURE__*/React.createElement("g", { fill: fg },
      /*#__PURE__*/React.createElement("rect", { x: 10, y: 25, width: 5, height: 14, rx: 2.5 }),
      /*#__PURE__*/React.createElement("rect", { x: 18, y: 18, width: 6, height: 28, rx: 3 }),
      /*#__PURE__*/React.createElement("rect", { x: 40, y: 18, width: 6, height: 28, rx: 3 }),
      /*#__PURE__*/React.createElement("rect", { x: 49, y: 25, width: 5, height: 14, rx: 2.5 }),
      /*#__PURE__*/React.createElement("path", { d: "M34.5 19 26 34h6l-2.5 11L38 30h-6l2.5-11z" })));
}
function Wordmark({
  size = 20,
  tone = 'dark',
  mark = true,
  text = true,
  style
}) {
  const c = tone === 'light' ? 'var(--white)' : 'var(--grey-900)';
  return /*#__PURE__*/React.createElement("span", {
    role: "img",
    "aria-label": "Dumbbel.fit",
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: Math.round(size * 0.45),
      color: c,
      whiteSpace: 'nowrap',
      ...style
    }
  }, mark ? /*#__PURE__*/React.createElement(LogoMark, { size: Math.round(size * 1.6), tone }) : null,
  text ? /*#__PURE__*/React.createElement("span", {
    style: { display: 'inline-flex', alignItems: 'baseline', font: '700 ' + size + 'px/1 var(--font-display)', letterSpacing: '-0.015em' }
  }, "Dumbbel", /*#__PURE__*/React.createElement("span", {
    style: { fontWeight: 400, opacity: tone === 'light' ? .6 : .45, letterSpacing: '-0.02em' }
  }, ".fit")) : null);
}
Object.assign(__ds_scope, { LogoMark });
Object.assign(__ds_scope, { Wordmark });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Wordmark.jsx", error: String((e && e.message) || e) }); }

// components/data/BarChart.jsx
try { (() => {
function BarChart({
  data = [],
  height = 180,
  highlightIndex,
  format = v => v,
  showValues = false,
  showAxis = true,
  color = 'var(--grey-900)',
  mutedColor = 'var(--grey-200)',
  accent = false,
  style
}) {
  const [hv, setHv] = React.useState(null);
  const max = Math.max(1, ...data.map(d => d.value));
  const hi = highlightIndex == null ? data.length - 1 : highlightIndex;
  const hc = accent ? 'var(--ember-500)' : color;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      display: 'flex',
      alignItems: 'flex-end',
      gap: 'clamp(3px,1.2%,10px)',
      height
    }
  }, [0.25, 0.5, 0.75, 1].map(g => /*#__PURE__*/React.createElement("span", {
    key: g,
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: g * 100 + '%',
      height: 1,
      background: 'var(--chart-grid)'
    }
  })), data.map((d, i) => {
    const on = hv === i || hv == null && i === hi;
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      onMouseEnter: () => setHv(i),
      onMouseLeave: () => setHv(null),
      style: {
        position: 'relative',
        flex: 1,
        height: '100%',
        display: 'flex',
        alignItems: 'flex-end'
      }
    }, hv === i || showValues ? /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        bottom: 'calc(' + d.value / max * 100 + '% + 6px)',
        left: '50%',
        transform: 'translateX(-50%)',
        font: '500 11px/1 var(--font-sans)',
        color: 'var(--text-primary)',
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums',
        background: hv === i ? 'var(--white)' : 'transparent',
        padding: hv === i ? '3px 5px' : 0,
        borderRadius: 5,
        boxShadow: hv === i ? 'var(--shadow-pop)' : 'none',
        zIndex: 1
      }
    }, format(d.value)) : null, /*#__PURE__*/React.createElement("div", {
      style: {
        width: '100%',
        height: Math.max(2, d.value / max * 100) + '%',
        background: on ? hc : mutedColor,
        borderRadius: '5px 5px 2px 2px',
        transition: 'background var(--dur-fast) var(--ease-out),height var(--dur-slow) var(--ease-out)'
      }
    }));
  })), showAxis ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 'clamp(3px,1.2%,10px)'
    }
  }, data.map((d, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      flex: 1,
      textAlign: 'center',
      font: '400 11px/1 var(--font-sans)',
      color: i === hi ? 'var(--text-primary)' : 'var(--text-tertiary)',
      whiteSpace: 'nowrap',
      overflow: 'hidden'
    }
  }, d.label))) : null);
}
Object.assign(__ds_scope, { BarChart });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/data/BarChart.jsx", error: String((e && e.message) || e) }); }

// components/data/DataTable.jsx
try { (() => {
function DataTable({
  columns = [],
  rows = [],
  rowKey = 'id',
  onRowClick,
  selectable = false,
  selected = [],
  onSelect,
  loading = false,
  empty,
  dense = false,
  stickyHeader = false,
  style
}) {
  const [hv, setHv] = React.useState(null);
  const all = rows.length > 0 && selected.length === rows.length;
  const ph = dense ? '10px 12px' : '14px 16px';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      border: '1px solid var(--border-default)',
      borderRadius: 'var(--radius-lg)',
      overflow: 'auto',
      background: 'var(--white)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("table", {
    style: {
      width: '100%',
      borderCollapse: 'collapse',
      font: 'var(--type-body-s)',
      color: 'var(--text-primary)'
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, selectable ? /*#__PURE__*/React.createElement("th", {
    style: {
      width: 44,
      padding: '0 0 0 16px',
      background: 'var(--grey-25)',
      borderBottom: '1px solid var(--border-default)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Checkbox, {
    checked: all,
    indeterminate: !all && selected.length > 0,
    onChange: () => onSelect && onSelect(all ? [] : rows.map(r => r[rowKey]))
  })) : null, columns.map(c => /*#__PURE__*/React.createElement("th", {
    key: c.key,
    style: {
      position: stickyHeader ? 'sticky' : undefined,
      top: 0,
      textAlign: c.align || 'left',
      width: c.width,
      padding: dense ? '8px 12px' : '10px 16px',
      background: 'var(--th-bg, var(--grey-25))',
      borderBottom: '1px solid var(--border-default)',
      font: 'var(--th-font, 500 12px/1.2 var(--font-sans))',
      textTransform: 'var(--th-tt, none)',
      letterSpacing: 'var(--th-ls, normal)',
      color: 'var(--text-secondary)',
      whiteSpace: 'nowrap'
    }
  }, c.label)))), /*#__PURE__*/React.createElement("tbody", null, loading ? Array.from({
    length: 5
  }).map((_, i) => /*#__PURE__*/React.createElement("tr", {
    key: i
  }, selectable ? /*#__PURE__*/React.createElement("td", null) : null, columns.map(c => /*#__PURE__*/React.createElement("td", {
    key: c.key,
    style: {
      padding: ph,
      borderBottom: '1px solid var(--border-subtle)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      height: 12,
      width: 40 + (i * 17 + c.key.length * 13) % 50 + '%',
      borderRadius: 4,
      background: 'linear-gradient(90deg,var(--grey-100),var(--grey-50),var(--grey-100))',
      backgroundSize: '200% 100%',
      animation: 'dbf-shimmer 1.4s linear infinite'
    }
  }))))) : rows.length === 0 ? /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    colSpan: columns.length + (selectable ? 1 : 0),
    style: {
      padding: 48,
      textAlign: 'center',
      color: 'var(--text-tertiary)'
    }
  }, empty || 'Nothing here yet')) : rows.map((r, i) => {
    const k = r[rowKey];
    const sel = selected.includes(k);
    return /*#__PURE__*/React.createElement("tr", {
      key: k,
      onClick: onRowClick ? () => onRowClick(r) : undefined,
      onMouseEnter: () => setHv(k),
      onMouseLeave: () => setHv(null),
      style: {
        cursor: onRowClick ? 'pointer' : undefined,
        background: sel ? 'var(--grey-50)' : hv === k && onRowClick ? 'var(--grey-25)' : 'transparent',
        transition: 'background var(--dur-fast) var(--ease-out)'
      }
    }, selectable ? /*#__PURE__*/React.createElement("td", {
      style: {
        padding: '0 0 0 16px',
        borderBottom: i === rows.length - 1 ? 'none' : '1px solid var(--border-subtle)'
      },
      onClick: e => e.stopPropagation()
    }, /*#__PURE__*/React.createElement(__ds_scope.Checkbox, {
      checked: sel,
      onChange: () => onSelect && onSelect(sel ? selected.filter(x => x !== k) : [...selected, k])
    })) : null, columns.map(c => /*#__PURE__*/React.createElement("td", {
      key: c.key,
      style: {
        padding: ph,
        textAlign: c.align || 'left',
        borderBottom: i === rows.length - 1 ? 'none' : '1px solid var(--border-subtle)',
        whiteSpace: c.wrap ? 'normal' : 'nowrap',
        fontVariantNumeric: c.align === 'right' ? 'tabular-nums' : undefined,
        color: c.muted ? 'var(--text-secondary)' : undefined
      }
    }, c.render ? c.render(r) : r[c.key])));
  }))));
}
Object.assign(__ds_scope, { DataTable });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/data/DataTable.jsx", error: String((e && e.message) || e) }); }

// components/data/LineChart.jsx
try { (() => {
function LineChart({
  series = [],
  labels = [],
  height = 200,
  format = v => v,
  area = true,
  showAxis = true,
  style
}) {
  const W = 600,
    H = height;
  const ref = React.useRef(null);
  const [hv, setHv] = React.useState(null);
  const all = series.flatMap(s => s.data);
  const max = Math.max(1, ...all) * 1.1;
  const min = 0;
  const n = Math.max(...series.map(s => s.data.length), 1);
  const x = i => n === 1 ? W / 2 : i * (W / (n - 1));
  const y = v => H - (v - min) / (max - min) * H;
  const path = d => d.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const cols = ['var(--grey-900)', 'var(--grey-400)', 'var(--ember-500)'];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: ref,
    style: {
      position: 'relative',
      height
    },
    onMouseLeave: () => setHv(null),
    onMouseMove: e => {
      const r = ref.current.getBoundingClientRect();
      setHv(Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left) / r.width * (n - 1)))));
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: '0 0 ' + W + ' ' + H,
    preserveAspectRatio: "none",
    width: "100%",
    height: H,
    style: {
      display: 'block',
      overflow: 'visible'
    }
  }, [0.25, 0.5, 0.75].map(g => /*#__PURE__*/React.createElement("line", {
    key: g,
    x1: "0",
    x2: W,
    y1: H * g,
    y2: H * g,
    stroke: "var(--chart-grid)",
    strokeWidth: "1",
    vectorEffect: "non-scaling-stroke"
  })), /*#__PURE__*/React.createElement("line", {
    x1: "0",
    x2: W,
    y1: H,
    y2: H,
    stroke: "var(--grey-200)",
    strokeWidth: "1",
    vectorEffect: "non-scaling-stroke"
  }), series.map((s, si) => {
    const c = s.color || cols[si % 3];
    return /*#__PURE__*/React.createElement("g", {
      key: si
    }, area && si === 0 ? /*#__PURE__*/React.createElement("path", {
      d: path(s.data) + ' L' + x(s.data.length - 1) + ' ' + H + ' L0 ' + H + ' Z',
      fill: c,
      opacity: "0.06"
    }) : null, /*#__PURE__*/React.createElement("path", {
      d: path(s.data),
      fill: "none",
      stroke: c,
      strokeWidth: si === 0 ? 2 : 1.5,
      strokeDasharray: s.dashed ? '4 4' : undefined,
      vectorEffect: "non-scaling-stroke",
      strokeLinejoin: "round",
      strokeLinecap: "round"
    }));
  }), hv != null ? /*#__PURE__*/React.createElement("line", {
    x1: x(hv),
    x2: x(hv),
    y1: "0",
    y2: H,
    stroke: "var(--grey-300)",
    strokeWidth: "1",
    vectorEffect: "non-scaling-stroke"
  }) : null), hv != null ? series.map((s, si) => /*#__PURE__*/React.createElement("span", {
    key: si,
    style: {
      position: 'absolute',
      left: x(hv) / W * 100 + '%',
      top: y(s.data[hv]),
      width: 8,
      height: 8,
      marginLeft: -4,
      marginTop: -4,
      borderRadius: '50%',
      background: 'var(--white)',
      border: '2px solid ' + (s.color || cols[si % 3])
    }
  })) : null, hv != null ? /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      left: x(hv) / W * 100 + '%',
      top: -8,
      transform: 'translate(' + (hv > n / 2 ? '-105%' : '5%') + ',0)',
      padding: '8px 10px',
      background: 'var(--white)',
      border: '1px solid var(--grey-200)',
      borderRadius: 10,
      boxShadow: 'var(--shadow-pop)',
      font: 'var(--type-caption)',
      whiteSpace: 'nowrap',
      pointerEvents: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      color: 'var(--text-tertiary)',
      marginBottom: 4
    }
  }, labels[hv]), series.map((s, si) => /*#__PURE__*/React.createElement("div", {
    key: si,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      color: 'var(--text-primary)',
      fontWeight: 500,
      fontVariantNumeric: 'tabular-nums'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 8,
      height: 2,
      background: s.color || cols[si % 3]
    }
  }), s.name, ": ", format(s.data[hv])))) : null), showAxis && labels.length ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between'
    }
  }, (() => {
    // at most 6 dates, evenly spaced, so they never spill out on a phone
    const k = labels.length, step = Math.max(1, Math.ceil((k - 1) / 5));
    const keep = labels.map((_, i) => i % step === 0 && (i + step <= k - 1 || i === k - 1 || k - 1 - i >= step / 2));
    keep[k - 1] = true;
    return labels.map((l, i) => keep[i] ? /*#__PURE__*/React.createElement("span", {
      key: i,
      style: {
        font: '400 11px/1 var(--font-sans)',
        color: 'var(--text-tertiary)',
        whiteSpace: 'nowrap'
      }
    }, l) : null);
  })()) : null);
}
Object.assign(__ds_scope, { LineChart });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/data/LineChart.jsx", error: String((e && e.message) || e) }); }

// components/data/ProgressBar.jsx
try { (() => {
function ProgressBar({
  value = 0,
  max = 1,
  tone = 'default',
  height = 6,
  label,
  valueLabel,
  style
}) {
  const p = Math.max(0, Math.min(1, value / max)) * 100;
  const c = {
    default: 'var(--grey-900)',
    accent: 'var(--ember-500)',
    success: 'var(--green-600)',
    warning: 'var(--amber-600)',
    danger: 'var(--red-600)'
  }[tone];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      ...style
    }
  }, label || valueLabel ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      font: 'var(--type-body-s)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-secondary)'
    }
  }, label), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 500,
      fontVariantNumeric: 'tabular-nums'
    }
  }, valueLabel)) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      height,
      borderRadius: height,
      background: 'var(--grey-100)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: p + '%',
      height: '100%',
      borderRadius: height,
      background: c,
      transition: 'width var(--dur-slow) var(--ease-out)'
    }
  })));
}
Object.assign(__ds_scope, { ProgressBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/data/ProgressBar.jsx", error: String((e && e.message) || e) }); }

// components/data/ProgressRing.jsx
try { (() => {
function ProgressRing({
  value = 0,
  size = 120,
  stroke = 10,
  label,
  sublabel,
  color = 'var(--grey-900)',
  track = 'var(--grey-100)',
  accent = false,
  children,
  style
}) {
  const r = (size - stroke) / 2,
    c = 2 * Math.PI * r,
    v = Math.max(0, Math.min(1, value));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: size,
      height: size,
      flex: 'none',
      ...style
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    style: {
      transform: 'rotate(-90deg)'
    }
  }, /*#__PURE__*/React.createElement("circle", {
    cx: size / 2,
    cy: size / 2,
    r: r,
    fill: "none",
    stroke: track,
    strokeWidth: stroke
  }), /*#__PURE__*/React.createElement("circle", {
    cx: size / 2,
    cy: size / 2,
    r: r,
    fill: "none",
    stroke: accent ? 'var(--ember-500)' : color,
    strokeWidth: stroke,
    strokeLinecap: "round",
    strokeDasharray: c,
    strokeDashoffset: c * (1 - v),
    style: {
      transition: 'stroke-dashoffset var(--dur-reveal) var(--ease-out)'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      gap: 2
    }
  }, children || /*#__PURE__*/React.createElement(React.Fragment, null, label != null ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 ' + Math.round(size * 0.22) + 'px/1 var(--font-display)',
      letterSpacing: '-0.015em',
      fontVariantNumeric: 'tabular-nums'
    }
  }, label) : null, sublabel ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 ' + Math.max(11, Math.round(size * 0.1)) + 'px/1.2 var(--font-sans)',
      color: 'var(--text-tertiary)'
    }
  }, sublabel) : null)));
}
Object.assign(__ds_scope, { ProgressRing });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/data/ProgressRing.jsx", error: String((e && e.message) || e) }); }

// components/data/StatCard.jsx
try { (() => {
function StatCard({
  label,
  value,
  delta,
  trend = 'up',
  hint,
  icon,
  size = 'md',
  variant = 'default',
  onClick,
  style
}) {
  const inv = variant === 'inverse';
  const tc = trend === 'up' ? 'var(--green-600)' : trend === 'down' ? 'var(--red-600)' : 'var(--grey-500)';
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: size === 'sm' ? 8 : 12,
      padding: size === 'sm' ? 16 : 20,
      background: inv ? 'var(--grey-950)' : 'var(--card-bg, var(--white))',
      backdropFilter: 'var(--glass-blur, none)',
      WebkitBackdropFilter: 'var(--glass-blur, none)',
      color: inv ? 'var(--white)' : 'var(--text-primary)',
      border: '1px solid ' + (inv ? 'var(--grey-950)' : 'var(--glass-edge, var(--border-default))'),
      borderRadius: 'var(--radius-lg)',
      cursor: onClick ? 'pointer' : undefined,
      minWidth: 0,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 13px/1.3 var(--font-sans)',
      color: inv ? 'rgba(255,255,255,.6)' : 'var(--text-secondary)'
    }
  }, label), icon ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 16,
    color: inv ? 'rgba(255,255,255,.5)' : 'var(--grey-400)'
  }) : null), /*#__PURE__*/React.createElement("div", {
    style: {
      font: size === 'sm' ? '600 24px/1 var(--font-display)' : size === 'lg' ? '600 40px/1 var(--font-display)' : 'var(--type-metric)',
      letterSpacing: 'var(--tracking-metric)',
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap'
    }
  }, value), delta || hint ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      font: 'var(--type-caption)',
      color: inv ? 'rgba(255,255,255,.6)' : 'var(--text-tertiary)'
    }
  }, delta ? /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 2,
      color: tc,
      fontWeight: 500
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: trend === 'up' ? 'arrow-up-right' : trend === 'down' ? 'arrow-down-right' : 'minus',
    size: 13
  }), delta) : null, hint ? /*#__PURE__*/React.createElement("span", null, hint) : null) : null);
}
Object.assign(__ds_scope, { StatCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/data/StatCard.jsx", error: String((e && e.message) || e) }); }

// components/domain/AttendanceCalendar.jsx
try { (() => {
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Month grid of gym visits. Visited days are filled; streak runs are joined. */
function AttendanceCalendar({
  year = new Date().getFullYear(),
  month = new Date().getMonth(),
  visits = [],
  today,
  accent = true,
  compact = false,
  style
}) {
  const first = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  const has = d => visits.includes(d);
  const fill = accent ? 'var(--ember-500)' : 'var(--grey-900)';
  const sz = compact ? 30 : 36;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(7,1fr)',
      rowGap: 6
    }
  }, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => /*#__PURE__*/React.createElement("span", {
    key: 'h' + i,
    style: {
      textAlign: 'center',
      font: '500 11px/20px var(--font-sans)',
      color: 'var(--text-tertiary)'
    }
  }, d)), cells.map((d, i) => {
    if (!d) return /*#__PURE__*/React.createElement("span", {
      key: i
    });
    const v = has(d);
    const col = i % 7;
    const l = v && col > 0 && has(d - 1);
    const r = v && col < 6 && has(d + 1) && d < days;
    const fut = today && d > today;
    const isT = d === today;
    return /*#__PURE__*/React.createElement("span", {
      key: i,
      style: {
        position: 'relative',
        display: 'flex',
        justifyContent: 'center',
        height: sz
      }
    }, l ? /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        left: 0,
        right: '50%',
        top: 0,
        bottom: 0,
        background: accent ? 'var(--ember-100)' : 'var(--grey-200)'
      }
    }) : null, r ? /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        left: '50%',
        right: 0,
        top: 0,
        bottom: 0,
        background: accent ? 'var(--ember-100)' : 'var(--grey-200)'
      }
    }) : null, /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'relative',
        width: sz,
        height: sz,
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: v ? fill : 'transparent',
        color: v ? 'var(--white)' : fut ? 'var(--grey-300)' : 'var(--text-primary)',
        boxShadow: isT && !v ? 'inset 0 0 0 1.5px var(--grey-900)' : 'none',
        font: (v || isT ? '600' : '400') + ' 13px/1 var(--font-sans)',
        fontVariantNumeric: 'tabular-nums'
      }
    }, d));
  })));
}
Object.assign(__ds_scope, { AttendanceCalendar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/AttendanceCalendar.jsx", error: String((e && e.message) || e) }); }

// components/domain/ChatBubble.jsx
try { (() => {
/** AI nutrition chat message. Assistant messages can carry a "based on" footnote for transparency. */
function ChatBubble({
  role = 'assistant',
  children,
  basedOn,
  typing = false,
  style
}) {
  const me = role === 'user';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: me ? 'flex-end' : 'flex-start',
      gap: 6,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: '86%',
      padding: typing ? '14px 16px' : '11px 14px',
      background: me ? 'var(--grey-900)' : 'var(--grey-100)',
      color: me ? 'var(--white)' : 'var(--text-primary)',
      borderRadius: me ? '18px 18px 6px 18px' : '18px 18px 18px 6px',
      font: '400 15px/1.45 var(--font-sans)',
      textWrap: 'pretty'
    }
  }, typing ? /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      gap: 4
    }
  }, [0, 1, 2].map(i => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      width: 6,
      height: 6,
      borderRadius: '50%',
      background: 'var(--grey-500)',
      animation: 'dbf-rise .9s ' + i * 0.15 + 's ease-in-out infinite alternate'
    }
  }))) : children), basedOn && !me ? /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      font: 'var(--type-caption)',
      color: 'var(--text-tertiary)',
      paddingLeft: 4
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "info",
    size: 12
  }), "Based on ", basedOn) : null);
}
Object.assign(__ds_scope, { ChatBubble });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/ChatBubble.jsx", error: String((e && e.message) || e) }); }

// components/domain/ImagePlaceholder.jsx
try { (() => {
/** Neutral slot for photography that has not been supplied yet. Swap for a real <img>. */
function ImagePlaceholder({
  label = 'Photo',
  ratio,
  tone = 'light',
  icon = 'image',
  style
}) {
  const dark = tone === 'dark';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '100%',
      aspectRatio: ratio,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      gap: 8,
      background: dark ? 'linear-gradient(160deg,#1c1c1e,#0a0a0a)' : 'linear-gradient(160deg,var(--grey-100),var(--grey-200))',
      color: dark ? 'rgba(255,255,255,.35)' : 'var(--grey-500)',
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      ...style
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 22
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 12px/1.2 var(--font-sans)',
      letterSpacing: '.01em',
      textAlign: 'center',
      padding: '0 12px'
    }
  }, label));
}
Object.assign(__ds_scope, { ImagePlaceholder });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/ImagePlaceholder.jsx", error: String((e && e.message) || e) }); }

// components/domain/GymProfileCard.jsx
try { (() => {
/** Public gym card — used in the gym profile preview and (later) Discover. */
function GymProfileCard({
  name,
  area,
  city = 'Hyderabad',
  cover,
  logo,
  hours,
  facilities = [],
  priceFrom,
  verified = true,
  openNow = true,
  onClick,
  style
}) {
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    style: {
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--white)',
      border: '1px solid var(--border-default)',
      borderRadius: 'var(--radius-xl)',
      overflow: 'hidden',
      cursor: onClick ? 'pointer' : undefined,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      aspectRatio: '16/9'
    }
  }, cover ? /*#__PURE__*/React.createElement("img", {
    src: cover,
    alt: "",
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      display: 'block'
    }
  }) : /*#__PURE__*/React.createElement(__ds_scope.ImagePlaceholder, {
    label: "Gym cover photo",
    style: {
      height: '100%',
      borderRadius: 0
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 12,
      left: 12
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    tone: openNow ? 'inverse' : 'neutral'
  }, openNow ? 'Open now' : 'Closed'))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      padding: 18
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Avatar, {
    name: name,
    src: logo,
    size: 40,
    square: true
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      font: '600 16px/1.25 var(--font-sans)',
      letterSpacing: '-0.01em'
    }
  }, name, verified ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "badge-check",
    size: 15,
    color: "var(--grey-900)",
    title: "Verified gym"
  }) : null), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)'
    }
  }, area, ", ", city))), facilities.length ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6
    }
  }, facilities.slice(0, 4).map(f => /*#__PURE__*/React.createElement("span", {
    key: f,
    style: {
      padding: '5px 10px',
      borderRadius: 'var(--radius-pill)',
      background: 'var(--grey-100)',
      font: '500 12px/1 var(--font-sans)',
      color: 'var(--grey-700)'
    }
  }, f)), facilities.length > 4 ? /*#__PURE__*/React.createElement("span", {
    style: {
      padding: '5px 4px',
      font: '500 12px/1 var(--font-sans)',
      color: 'var(--grey-500)'
    }
  }, "+", facilities.length - 4) : null) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      font: 'var(--type-body-s)',
      paddingTop: 12,
      borderTop: '1px solid var(--border-subtle)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      color: 'var(--text-secondary)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "clock",
    size: 14
  }), hours), priceFrom ? /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-tertiary)'
    }
  }, "from "), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600
    }
  }, priceFrom), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-tertiary)'
    }
  }, "/mo")) : null)));
}
Object.assign(__ds_scope, { GymProfileCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/GymProfileCard.jsx", error: String((e && e.message) || e) }); }

// components/domain/MacroRow.jsx
try { (() => {
/** Nutrient progress vs target — protein, carbs, fat, water, calories. */
function MacroRow({
  label,
  value = 0,
  target = 1,
  unit = 'g',
  tone = 'default',
  note,
  style
}) {
  const p = Math.min(1, value / target);
  const c = tone === 'accent' ? 'var(--ember-500)' : 'var(--grey-900)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 14px/1.2 var(--font-sans)'
    }
  }, label), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 15px/1 var(--font-sans)',
      color: 'var(--text-primary)'
    }
  }, value), " / ", target, " ", unit)), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 8,
      borderRadius: 4,
      background: 'var(--grey-100)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: p * 100 + '%',
      height: '100%',
      background: c,
      borderRadius: 4,
      transition: 'width var(--dur-slow) var(--ease-out)'
    }
  })), note ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--text-tertiary)'
    }
  }, note) : null);
}
Object.assign(__ds_scope, { MacroRow });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/MacroRow.jsx", error: String((e && e.message) || e) }); }

// components/domain/MemberCard.jsx
try { (() => {
const ST = {
  active: ['success', 'Active'],
  expiring: ['warning', 'Expiring'],
  expired: ['danger', 'Expired'],
  frozen: ['info', 'Frozen'],
  suspended: ['warning', 'Suspended'],
  inactive: ['neutral', 'Inactive'],
  pending: ['warning', 'Payment due']
};
/** Member summary. layout="row" for mobile lists, "card" for grids/profile headers. */
function MemberCard({
  name,
  photo,
  phone,
  memberId,
  plan,
  status = 'active',
  expiry,
  lastVisit,
  appLinked = false,
  layout = 'row',
  onClick,
  trailing,
  style
}) {
  const [h, setH] = React.useState(false);
  const s = ST[status] || ST.active;
  if (layout === 'card') return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      padding: 20,
      background: 'var(--white)',
      border: '1px solid var(--border-default)',
      borderRadius: 'var(--radius-lg)',
      cursor: onClick ? 'pointer' : undefined,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Avatar, {
    name: name,
    src: photo,
    size: 52
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 16px/1.25 var(--font-sans)',
      letterSpacing: '-0.01em'
    }
  }, name), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, phone)), /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    tone: s[0],
    dot: true
  }, s[1])), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 12,
      font: 'var(--type-body-s)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-tertiary)'
    }
  }, "Plan"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 500
    }
  }, plan)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-tertiary)'
    }
  }, status === 'expired' ? 'Expired' : 'Valid till'), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 500
    }
  }, expiry)), memberId ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-tertiary)'
    }
  }, "Member ID"), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-mono)'
    }
  }, memberId)) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-tertiary)'
    }
  }, "App"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 500,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: appLinked ? 'smartphone' : 'smartphone-nfc',
    size: 13,
    color: appLinked ? 'var(--green-600)' : 'var(--grey-400)'
  }), appLinked ? 'Linked' : 'Not linked'))));
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '12px 16px',
      background: h && onClick ? 'var(--grey-50)' : 'var(--white)',
      cursor: onClick ? 'pointer' : undefined,
      ...style
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Avatar, {
    name: name,
    src: photo,
    size: 40
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 15px/1.25 var(--font-sans)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, name), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-tertiary)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, plan, expiry ? ' · ' + (status === 'expired' ? 'ended ' : 'till ') + expiry : '', lastVisit ? ' · ' + lastVisit : '')), trailing || /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    tone: s[0],
    size: "sm"
  }, s[1]));
}
Object.assign(__ds_scope, { MemberCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/MemberCard.jsx", error: String((e && e.message) || e) }); }

// components/domain/MembershipCard.jsx
try { (() => {
const ST = {
  active: ['success', 'Active'],
  expiring: ['warning', 'Expiring soon'],
  expired: ['danger', 'Expired'],
  frozen: ['info', 'Frozen'],
  suspended: ['warning', 'Suspended'],
  cancelled: ['neutral', 'Cancelled'],
  upcoming: ['neutral', 'Starts soon']
};
function MembershipCard({
  gymName,
  branch,
  plan,
  startDate,
  endDate,
  status = 'active',
  daysLeft,
  totalDays,
  price,
  membershipId,
  onClick,
  selected = false,
  actions,
  style
}) {
  const s = ST[status] || ST.active;
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      padding: 20,
      background: 'var(--white)',
      border: selected ? '1px solid var(--btn-primary, var(--grey-900))' : 'var(--card-border, 1px solid var(--border-default))',
      boxShadow: selected ? '0 0 0 1px var(--grey-900)' : 'none',
      borderRadius: 'var(--radius-lg)',
      cursor: onClick ? 'pointer' : undefined,
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      minWidth: 0
    }
  }, gymName ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 13px/1.2 var(--font-sans)',
      color: 'var(--text-secondary)'
    }
  }, gymName, branch ? ' · ' + branch : '') : null, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 17px/1.25 var(--font-sans)',
      letterSpacing: '-0.012em'
    }
  }, plan)), /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    tone: s[0],
    dot: true
  }, s[1])), daysLeft != null && totalDays ? /*#__PURE__*/React.createElement(__ds_scope.ProgressBar, {
    value: Math.max(0, daysLeft),
    max: totalDays,
    tone: status === 'expiring' ? 'warning' : status === 'expired' ? 'danger' : 'default',
    height: 4
  }) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      gap: 12,
      font: 'var(--type-body-s)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-secondary)'
    }
  }, startDate, " \u2013 ", endDate), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 500,
      fontVariantNumeric: 'tabular-nums'
    }
  }, status === 'expired' ? 'Ended' : daysLeft != null ? daysLeft + ' days left' : price)), membershipId || actions ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingTop: 12,
      borderTop: '1px solid var(--border-subtle)'
    }
  }, membershipId ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-mono)',
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, membershipId) : /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6
    }
  }, actions)) : null);
}
Object.assign(__ds_scope, { MembershipCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/MembershipCard.jsx", error: String((e && e.message) || e) }); }

// components/domain/PaymentCard.jsx
try { (() => {
const M = {
  upi: ['smartphone', 'UPI'],
  cash: ['banknote', 'Cash'],
  card: ['credit-card', 'Card'],
  bank: ['landmark', 'Bank transfer'],
  online: ['globe', 'Online']
};
const ST = {
  paid: ['success', 'Paid'],
  partial: ['warning', 'Part paid'],
  pending: ['warning', 'Pending'],
  failed: ['danger', 'Failed'],
  refunded: ['neutral', 'Refunded'],
  refund_pending: ['warning', 'Refund pending']
};
const inr = n => '₹' + Number(n).toLocaleString('en-IN');
/** Payment row. source="app" marks payments made through DUMBBEL.fit (auto-reconciled, never double-counted). */
function PaymentCard({
  member,
  amount,
  due,
  method = 'upi',
  date,
  txnId,
  status = 'paid',
  source = 'manual',
  recordedBy,
  plan,
  onClick,
  style
}) {
  const [h, setH] = React.useState(false);
  const m = M[method] || M.upi;
  const s = ST[status] || ST.paid;
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '12px 16px',
      background: h && onClick ? 'var(--grey-50)' : 'var(--white)',
      cursor: onClick ? 'pointer' : undefined,
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 40,
      height: 40,
      flex: 'none',
      borderRadius: 12,
      background: source === 'app' ? 'var(--grey-900)' : 'var(--grey-100)',
      color: source === 'app' ? 'var(--white)' : 'var(--grey-800)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: source === 'app' ? 'zap' : m[0],
    size: 18
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 15px/1.25 var(--font-sans)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, member), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-tertiary)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, m[1], " \xB7 ", date, source === 'app' ? ' · via DUMBBEL.fit' : recordedBy ? ' · by ' + recordedBy : '')), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 15px/1 var(--font-sans)',
      fontVariantNumeric: 'tabular-nums',
      color: status === 'refunded' ? 'var(--text-tertiary)' : status === 'failed' ? 'var(--red-600)' : 'var(--text-primary)',
      textDecoration: status === 'refunded' ? 'line-through' : 'none'
    }
  }, inr(amount)), status === 'paid' ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--text-tertiary)',
      fontFamily: 'var(--font-mono)'
    }
  }, txnId) : /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    tone: s[0],
    size: "sm"
  }, status === 'partial' && due ? inr(due) + ' due' : s[1])));
}
Object.assign(__ds_scope, { inr, PaymentCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/PaymentCard.jsx", error: String((e && e.message) || e) }); }

// components/domain/QRCode.jsx
try { (() => {
/** Visual stand-in for a rotating, server-signed QR token. Encodes nothing — real codes come from the backend. */
function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) % 1000 / 1000;
  };
}
function QRCode({
  value = 'DBF-TOKEN',
  size = 200,
  color = 'var(--grey-950)',
  background = 'var(--white)',
  modules = 29,
  style
}) {
  const N = modules;
  const r = rng(value);
  const cells = [];
  const inFinder = (x, y) => x < 8 && y < 8 || x > N - 9 && y < 8 || x < 8 && y > N - 9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (inFinder(x, y)) continue;
    if (r() > 0.52) cells.push([x, y]);
  }
  const finder = (x, y) => /*#__PURE__*/React.createElement("g", {
    key: x + '-' + y
  }, /*#__PURE__*/React.createElement("rect", {
    x: x,
    y: y,
    width: "7",
    height: "7",
    rx: "1.6",
    fill: color
  }), /*#__PURE__*/React.createElement("rect", {
    x: x + 1,
    y: y + 1,
    width: "5",
    height: "5",
    rx: "1.1",
    fill: background
  }), /*#__PURE__*/React.createElement("rect", {
    x: x + 2,
    y: y + 2,
    width: "3",
    height: "3",
    rx: ".7",
    fill: color
  }));
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: '-1 -1 ' + (N + 2) + ' ' + (N + 2),
    width: size,
    height: size,
    role: "img",
    "aria-label": "Membership QR code",
    style: {
      display: 'block',
      background,
      borderRadius: size * 0.04,
      ...style
    }
  }, cells.map(([x, y]) => /*#__PURE__*/React.createElement("rect", {
    key: x + '.' + y,
    x: x + .08,
    y: y + .08,
    width: ".84",
    height: ".84",
    rx: ".22",
    fill: color
  })), finder(0, 0), finder(N - 7, 0), finder(0, N - 7));
}
Object.assign(__ds_scope, { QRCode });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/QRCode.jsx", error: String((e && e.message) || e) }); }

// components/domain/QRCard.jsx
try { (() => {
const ST = {
  active: ['Active', '#4ADE80'],
  expired: ['Expired', '#F26B5E'],
  suspended: ['Suspended', '#F5B547'],
  frozen: ['Frozen', '#9BB8F0']
};
/** Member's digital membership pass with rotating QR. */
function QRCard({
  memberName,
  memberId,
  gymName,
  branch,
  plan,
  validUntil,
  status = 'active',
  token = 't0',
  refreshIn = 30,
  onRefresh,
  checkedIn = false,
  compact = false,
  style
}) {
  const [t, setT] = React.useState(refreshIn);
  const [tok, setTok] = React.useState(token);
  React.useEffect(() => {
    if (status !== 'active') return;
    const id = setInterval(() => setT(x => {
      if (x <= 1) {
        setTok(k => k + '.');
        return refreshIn;
      }
      return x - 1;
    }), 1000);
    return () => clearInterval(id);
  }, [status, refreshIn]);
  const s = ST[status] || ST.active;
  const live = status === 'active';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      gap: compact ? 14 : 20,
      padding: compact ? 18 : 24,
      background: 'var(--grey-950)',
      color: 'var(--white)',
      borderRadius: 28,
      overflow: 'hidden',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Wordmark, {
    size: 15,
    tone: "light"
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      font: '500 12px/1 var(--font-sans)',
      color: 'rgba(255,255,255,.8)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 7,
      height: 7,
      borderRadius: '50%',
      background: s[1]
    }
  }), checkedIn ? 'Checked in today' : s[0])), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      alignSelf: 'center',
      padding: compact ? 12 : 16,
      background: 'var(--white)',
      borderRadius: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      filter: live ? 'none' : 'blur(6px)',
      opacity: live ? 1 : .35,
      transition: 'filter var(--dur-slow)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.QRCode, {
    value: tok + memberId,
    size: compact ? 160 : 208
  })), !live ? /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      color: 'var(--grey-900)',
      textAlign: 'center',
      padding: 24
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: status === 'expired' ? 'calendar-x' : status === 'frozen' ? 'snowflake' : 'ban',
    size: 26
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 15px/1.3 var(--font-sans)'
    }
  }, status === 'expired' ? 'Membership expired' : status === 'frozen' ? 'Membership frozen' : 'Access paused'), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--grey-600)'
    }
  }, status === 'expired' ? 'Renew to reactivate your QR' : status === 'frozen' ? 'Resume to check in' : 'Contact your gym front desk')) : null), live ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      font: '400 12px/1 var(--font-sans)',
      color: 'rgba(255,255,255,.55)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "shield-check",
    size: 14
  }), "Secure code \xB7 refreshes in ", /*#__PURE__*/React.createElement("span", {
    style: {
      fontVariantNumeric: 'tabular-nums',
      color: 'var(--white)'
    }
  }, "0:", String(t).padStart(2, '0')), onRefresh ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Refresh code",
    onClick: () => {
      setT(refreshIn);
      setTok(k => k + '.');
      onRefresh();
    },
    style: {
      display: 'flex',
      border: 'none',
      background: 'none',
      color: 'var(--white)',
      cursor: 'pointer',
      padding: 2
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "refresh-cw",
    size: 14
  })) : null) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr auto',
      gap: '14px 16px',
      paddingTop: compact ? 12 : 16,
      borderTop: '1px solid rgba(255,255,255,.1)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 18px/1.2 var(--font-display)',
      letterSpacing: '-0.02em'
    }
  }, memberName), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 13px/1.3 var(--font-sans)',
      color: 'rgba(255,255,255,.6)'
    }
  }, gymName, branch ? ' · ' + branch : '')), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right',
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 11px/1 var(--font-mono)',
      color: 'rgba(255,255,255,.5)'
    }
  }, memberId)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 11px/1 var(--font-sans)',
      color: 'rgba(255,255,255,.45)',
      textTransform: 'uppercase',
      letterSpacing: '.06em'
    }
  }, "Plan"), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 14px/1.2 var(--font-sans)'
    }
  }, plan)), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right',
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 11px/1 var(--font-sans)',
      color: 'rgba(255,255,255,.45)',
      textTransform: 'uppercase',
      letterSpacing: '.06em'
    }
  }, status === 'expired' ? 'Ended' : 'Valid until'), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 14px/1.2 var(--font-sans)',
      color: status === 'expired' ? '#F26B5E' : 'var(--white)'
    }
  }, validUntil))));
}
Object.assign(__ds_scope, { QRCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/QRCard.jsx", error: String((e && e.message) || e) }); }

// components/domain/ScanResult.jsx
try { (() => {
const S = {
  success: {
    icon: 'check',
    bg: 'var(--green-600)',
    title: 'Checked in',
    tint: 'var(--green-50)'
  },
  duplicate: {
    icon: 'repeat',
    bg: 'var(--amber-600)',
    title: 'Already checked in',
    tint: 'var(--amber-50)'
  },
  expired: {
    icon: 'calendar-x',
    bg: 'var(--red-600)',
    title: 'Membership expired',
    tint: 'var(--red-50)'
  },
  suspended: {
    icon: 'ban',
    bg: 'var(--amber-600)',
    title: 'Membership suspended',
    tint: 'var(--amber-50)'
  },
  frozen: {
    icon: 'snowflake',
    bg: 'var(--blue-600)',
    title: 'Membership frozen',
    tint: 'var(--blue-50)'
  },
  invalid: {
    icon: 'qr-code',
    bg: 'var(--grey-900)',
    title: 'Invalid QR code',
    tint: 'var(--grey-100)'
  },
  notfound: {
    icon: 'user-x',
    bg: 'var(--grey-900)',
    title: 'Member not found',
    tint: 'var(--grey-100)'
  },
  wrongbranch: {
    icon: 'map-pin-off',
    bg: 'var(--amber-600)',
    title: 'Different branch',
    tint: 'var(--amber-50)'
  },
  network: {
    icon: 'wifi-off',
    bg: 'var(--grey-900)',
    title: 'Couldn’t reach server',
    tint: 'var(--grey-100)'
  },
  offline: {
    icon: 'cloud-off',
    bg: 'var(--grey-700)',
    title: 'Saved offline',
    tint: 'var(--grey-100)'
  }
};
/** Result panel after staff scans a member QR. Covers every validation outcome. */
function ScanResult({
  state = 'success',
  member,
  message,
  time,
  onPrimary,
  primaryLabel,
  onSecondary,
  secondaryLabel,
  style
}) {
  const s = S[state] || S.success;
  const showMember = member && !['invalid', 'notfound', 'network'].includes(state);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 20,
      padding: 24,
      background: 'var(--white)',
      borderRadius: 28,
      textAlign: 'center',
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 72,
      height: 72,
      borderRadius: '50%',
      background: s.bg,
      color: 'var(--white)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0 0 0 10px ' + s.tint,
      animation: 'dbf-rise var(--dur-slow) var(--ease-spring)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: s.icon,
    size: 32
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      margin: 0,
      font: '600 22px/1.2 var(--font-display)',
      letterSpacing: '-0.02em'
    }
  }, s.title), message ? /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)',
      maxWidth: 300,
      textWrap: 'pretty'
    }
  }, message) : null), showMember ? /*#__PURE__*/React.createElement("div", {
    style: {
      alignSelf: 'stretch',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      background: 'var(--grey-50)',
      borderRadius: 16,
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Avatar, {
    name: member.name,
    src: member.photo,
    size: 48
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 15px/1.2 var(--font-sans)'
    }
  }, member.name), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)'
    }
  }, member.plan, " \xB7 ", state === 'expired' ? 'ended' : 'till', " ", member.expiry), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--text-tertiary)'
    }
  }, member.branch, time ? ' · ' + time : ''))) : null, onPrimary || onSecondary ? /*#__PURE__*/React.createElement("div", {
    style: {
      alignSelf: 'stretch',
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, onPrimary ? /*#__PURE__*/React.createElement(__ds_scope.Button, {
    size: "lg",
    fullWidth: true,
    onClick: onPrimary
  }, primaryLabel || 'Scan next') : null, onSecondary ? /*#__PURE__*/React.createElement(__ds_scope.Button, {
    size: "lg",
    variant: "secondary",
    fullWidth: true,
    onClick: onSecondary
  }, secondaryLabel) : null) : null);
}
Object.assign(__ds_scope, { ScanResult });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/ScanResult.jsx", error: String((e && e.message) || e) }); }

// components/domain/StreakCard.jsx
try { (() => {
/** Current streak with week dots and next milestone. Tone is encouraging — never guilt. */
function StreakCard({
  current = 0,
  best = 0,
  week = [],
  weekTarget = 4,
  nextMilestone,
  message,
  variant = 'default',
  style
}) {
  const inv = variant === 'inverse';
  const done = week.filter(Boolean).length;
  const D = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 18,
      padding: 20,
      background: inv ? 'var(--grey-950)' : 'var(--white)',
      color: inv ? 'var(--white)' : 'var(--text-primary)',
      border: inv ? 'none' : 'var(--card-border, 1px solid var(--border-default))',
      borderRadius: 'var(--radius-xl)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      font: '500 13px/1 var(--font-sans)',
      color: inv ? 'rgba(255,255,255,.6)' : 'var(--text-secondary)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "flame",
    size: 15,
    color: "var(--ember-500)"
  }), "Current streak"), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 44px/1 var(--font-display)',
      letterSpacing: '-0.015em',
      fontVariantNumeric: 'tabular-nums'
    }
  }, current, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 17px/1 var(--font-sans)',
      letterSpacing: 0,
      marginLeft: 6,
      color: inv ? 'rgba(255,255,255,.6)' : 'var(--text-secondary)'
    }
  }, current === 1 ? 'day' : 'days'))), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right',
      font: 'var(--type-body-s)',
      color: inv ? 'rgba(255,255,255,.6)' : 'var(--text-secondary)'
    }
  }, "Personal best", /*#__PURE__*/React.createElement("div", {
    style: {
      font: '600 17px/1.3 var(--font-sans)',
      color: inv ? 'var(--white)' : 'var(--text-primary)'
    }
  }, best, " days"))), week.length ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between'
    }
  }, D.map((d, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 30,
      height: 30,
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: week[i] ? 'var(--ember-500)' : inv ? 'rgba(255,255,255,.08)' : 'var(--grey-100)',
      color: week[i] ? 'var(--white)' : inv ? 'rgba(255,255,255,.35)' : 'var(--grey-400)'
    }
  }, week[i] ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "check",
    size: 14
  }) : null), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 11px/1 var(--font-sans)',
      color: inv ? 'rgba(255,255,255,.5)' : 'var(--text-tertiary)'
    }
  }, d)))), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: inv ? 'rgba(255,255,255,.6)' : 'var(--text-secondary)'
    }
  }, done, " of ", weekTarget, " visits this week", nextMilestone ? ' · ' + nextMilestone : '')) : null, message ? /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: '400 14px/1.45 var(--font-sans)',
      color: inv ? 'rgba(255,255,255,.85)' : 'var(--text-primary)',
      textWrap: 'pretty'
    }
  }, message) : null);
}
Object.assign(__ds_scope, { StreakCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/domain/StreakCard.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Alert.jsx
try { (() => {
const T = {
  info: ['var(--grey-50)', 'var(--grey-900)', 'info'],
  success: ['var(--green-50)', 'var(--green-700)', 'circle-check'],
  warning: ['var(--amber-50)', 'var(--amber-700)', 'triangle-alert'],
  danger: ['var(--red-50)', 'var(--red-700)', 'circle-alert'],
  offline: ['var(--grey-900)', 'var(--white)', 'wifi-off']
};
function Alert({
  tone = 'info',
  title,
  children,
  icon,
  action,
  style
}) {
  const t = T[tone] || T.info;
  return /*#__PURE__*/React.createElement("div", {
    role: "alert",
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      padding: '14px 16px',
      background: t[0],
      borderRadius: 12,
      color: t[1],
      ...style
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon || t[2],
    size: 18,
    style: {
      marginTop: 1
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, title ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 14px/1.35 var(--font-sans)'
    }
  }, title) : null, children ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: tone === 'offline' ? 'rgba(255,255,255,.7)' : 'var(--text-secondary)'
    }
  }, children) : null), action ? /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      alignSelf: 'center'
    }
  }, action) : null);
}
Object.assign(__ds_scope, { Alert });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Alert.jsx", error: String((e && e.message) || e) }); }

// components/feedback/BottomSheet.jsx
try { (() => {
function useDsScrollLock(on) {
  React.useEffect(() => {
    if (!on) return undefined;
    const b = document.body;
    const prev = [b.style.overflow, b.style.overscrollBehavior];
    b.style.overflow = 'hidden'; b.style.overscrollBehavior = 'none';
    return () => { b.style.overflow = prev[0]; b.style.overscrollBehavior = prev[1]; requestAnimationFrame(() => window.scrollTo(window.scrollX, window.scrollY)); };
  }, [on]);
}
__ds_scope.useDsScrollLock = useDsScrollLock;
function BottomSheet({
  open = true,
  onClose,
  title,
  description,
  children,
  footer,
  contained = false,
  style
}) {
  useDsScrollLock(open && !contained);
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClose,
    style: {
      position: contained ? 'absolute' : 'fixed',
      inset: 0,
      zIndex: 90,
      background: 'var(--surface-overlay)',
      display: 'flex',
      alignItems: 'flex-end',
      overscrollBehavior: 'contain'
    }
  }, /*#__PURE__*/React.createElement("div", {
    role: "dialog",
    "aria-modal": "true",
    onClick: e => e.stopPropagation(),
    style: {
      width: '100%',
      maxWidth: 560,
      margin: '0 auto',
      maxHeight: contained ? '92%' : 'min(92dvh, 92vh)',
      background: 'var(--white)',
      borderRadius: '24px 24px 0 0',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      animation: 'dbf-rise var(--dur-slow) var(--ease-out)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: { flex: 'none', display: 'flex', flexDirection: 'column', borderBottom: title ? '1px solid var(--border-subtle)' : 'none' }
  }, /*#__PURE__*/React.createElement("span", {
    style: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, background: 'var(--grey-300)', margin: '8px 0 2px' }
  }), title ? /*#__PURE__*/React.createElement("div", {
    style: { display: 'flex', alignItems: 'flex-start', gap: 12, padding: '8px 12px 12px 20px' }
  }, /*#__PURE__*/React.createElement("div", {
    style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 4 }
  }, /*#__PURE__*/React.createElement("div", {
    style: { font: 'var(--type-h3)', letterSpacing: 'var(--tracking-h3)' }
  }, title), description ? /*#__PURE__*/React.createElement("p", {
    style: { margin: 0, font: 'var(--type-body-s)', color: 'var(--text-secondary)' }
  }, description) : null), onClose ? /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: "x", label: "Close", size: "sm", onClick: onClose
  }) : null) : null), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '1 1 auto',
      minHeight: 0,
      overflowY: 'auto',
      overflowX: 'hidden',
      touchAction: 'pan-y',
      overscrollBehavior: 'contain',
      WebkitOverflowScrolling: 'touch',
      padding: '16px 20px',
      paddingBottom: footer ? 16 : 'max(20px, env(safe-area-inset-bottom))'
    }
  }, children), footer ? /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      display: 'flex',
      gap: 8,
      padding: '12px 20px',
      paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
      borderTop: '1px solid var(--border-subtle)',
      background: 'var(--white)'
    }
  }, footer) : null));
}
Object.assign(__ds_scope, { BottomSheet });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/BottomSheet.jsx", error: String((e && e.message) || e) }); }

// components/feedback/ConfirmDialog.jsx
try { (() => {
function ConfirmDialog({
  open = true,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  icon,
  loading = false,
  onConfirm,
  onCancel,
  contained = false
}) {
  if (!open) return null;
  const danger = tone === 'danger';
  return /*#__PURE__*/React.createElement("div", {
    onClick: onCancel,
    style: {
      position: contained ? 'absolute' : 'fixed',
      inset: 0,
      zIndex: 110,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
      background: 'var(--surface-overlay)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    role: "alertdialog",
    onClick: e => e.stopPropagation(),
    style: {
      width: '100%',
      maxWidth: 380,
      padding: 24,
      background: 'var(--white)',
      borderRadius: 'var(--radius-xl)',
      boxShadow: 'var(--shadow-modal)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      animation: 'dbf-rise var(--dur-base) var(--ease-out)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 44,
      height: 44,
      borderRadius: 12,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: danger ? 'var(--red-50)' : 'var(--grey-100)',
      color: danger ? 'var(--red-600)' : 'var(--grey-900)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon || (danger ? 'triangle-alert' : 'circle-help'),
    size: 20
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      margin: 0,
      font: 'var(--type-h3)',
      letterSpacing: 'var(--tracking-h3)'
    }
  }, title), message ? /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)'
    }
  }, message) : null), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "secondary",
    fullWidth: true,
    onClick: onCancel
  }, cancelLabel), /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: danger ? 'danger' : 'primary',
    fullWidth: true,
    loading: loading,
    onClick: onConfirm
  }, confirmLabel))));
}
Object.assign(__ds_scope, { ConfirmDialog });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/ConfirmDialog.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Drawer.jsx
try { (() => {
function Drawer({
  open = true,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 440,
  side = 'right',
  contained = false,
  style
}) {
  __ds_scope.useDsScrollLock && __ds_scope.useDsScrollLock(open && !contained);
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClose,
    style: {
      position: contained ? 'absolute' : 'fixed',
      inset: 0,
      zIndex: 90,
      background: 'var(--surface-overlay)',
      display: 'flex',
      justifyContent: side === 'left' ? 'flex-start' : 'flex-end'
    }
  }, /*#__PURE__*/React.createElement("aside", {
    className: "dbf-drawer",
    role: "dialog",
    "aria-modal": "true",
    onClick: e => e.stopPropagation(),
    style: {
      width: '100%',
      maxWidth: width,
      height: '100%',
      background: 'var(--white)',
      display: 'flex',
      flexDirection: 'column',
      boxShadow: 'var(--shadow-modal)',
      animation: 'dbf-rise var(--dur-slow) var(--ease-out)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "dbf-drawer-head",
    style: {
      flex: 'none',
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      padding: '20px 24px',
      borderBottom: '1px solid var(--border-subtle)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      margin: 0,
      font: 'var(--type-h3)',
      letterSpacing: 'var(--tracking-h3)'
    }
  }, title), subtitle ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)'
    }
  }, subtitle) : null), onClose ? /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: "x",
    label: "Close",
    size: "sm",
    onClick: onClose
  }) : null), /*#__PURE__*/React.createElement("div", {
    className: "dbf-drawer-body",
    style: {
      flex: '1 1 auto',
      minHeight: 0,
      overflowY: 'auto',
      overflowX: 'hidden',
      overscrollBehavior: 'contain',
      padding: 24
    }
  }, children), footer ? /*#__PURE__*/React.createElement("div", {
    className: "dbf-drawer-foot",
    style: {
      flex: 'none',
      background: 'var(--white)',
      display: 'flex',
      gap: 8,
      justifyContent: 'flex-end',
      padding: '14px 24px',
      borderTop: '1px solid var(--border-subtle)'
    }
  }, footer) : null));
}
Object.assign(__ds_scope, { Drawer });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Drawer.jsx", error: String((e && e.message) || e) }); }

// components/feedback/EmptyState.jsx
try { (() => {
function EmptyState({
  icon = 'inbox',
  tone = 'empty',
  title,
  description,
  action,
  secondaryAction,
  compact = false,
  style
}) {
  const err = tone === 'error' || tone === 'offline';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      textAlign: 'center',
      gap: compact ? 12 : 16,
      padding: compact ? 24 : '48px 24px',
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: compact ? 44 : 56,
      height: compact ? 44 : 56,
      borderRadius: 16,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: err ? 'var(--red-50)' : 'var(--grey-100)',
      color: err ? 'var(--red-600)' : 'var(--grey-700)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: tone === 'offline' ? 'wifi-off' : tone === 'error' && icon === 'inbox' ? 'circle-alert' : icon,
    size: compact ? 20 : 24
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      maxWidth: 340
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      margin: 0,
      font: 'var(--type-h3)',
      letterSpacing: 'var(--tracking-h3)',
      color: 'var(--text-primary)'
    }
  }, title), description ? /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)',
      textWrap: 'pretty'
    }
  }, description) : null), action || secondaryAction ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      flexWrap: 'wrap',
      justifyContent: 'center'
    }
  }, secondaryAction, action) : null);
}
Object.assign(__ds_scope, { EmptyState });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/EmptyState.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Modal.jsx
try { (() => {
function Modal({
  open = true,
  onClose,
  title,
  description,
  children,
  footer,
  width = 480,
  contained = false,
  style
}) {
  __ds_scope.useDsScrollLock && __ds_scope.useDsScrollLock(open && !contained);
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClose,
    className: contained ? undefined : "dbf-modal-wrap",
    style: {
      position: contained ? 'absolute' : 'fixed',
      inset: 0,
      zIndex: 100,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
      background: 'var(--surface-overlay)',
      backdropFilter: 'blur(2px)',
      animation: 'dbf-rise var(--dur-base) var(--ease-out)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    role: "dialog",
    "aria-modal": "true",
    className: contained ? undefined : "dbf-modal",
    onClick: e => e.stopPropagation(),
    style: {
      width: '100%',
      maxWidth: width,
      maxHeight: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--white)',
      borderRadius: 'var(--radius-xl)',
      boxShadow: 'var(--shadow-modal)',
      overflow: 'hidden',
      ...style
    }
  }, title ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      padding: '22px 24px 0'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      margin: 0,
      font: 'var(--type-h3)',
      letterSpacing: 'var(--tracking-h3)'
    }
  }, title), description ? /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)'
    }
  }, description) : null), onClose ? /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: "x",
    label: "Close",
    size: "sm",
    onClick: onClose,
    style: {
      marginRight: -6,
      marginTop: -4
    }
  }) : null) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '20px 24px',
      overflowY: 'auto',
      overflowX: 'hidden',
      overscrollBehavior: 'contain',
      minHeight: 0,
      flex: '1 1 auto'
    }
  }, children), footer ? /*#__PURE__*/React.createElement("div", {
    className: "dbf-modal-foot",
    style: {
      display: 'flex',
      justifyContent: 'flex-end',
      gap: 8,
      padding: '14px 24px',
      borderTop: '1px solid var(--border-subtle)',
      background: 'var(--grey-25)'
    }
  }, footer) : null));
}
Object.assign(__ds_scope, { Modal });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Modal.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Skeleton.jsx
try { (() => {
function Skeleton({
  width = '100%',
  height = 14,
  radius = 6,
  circle = false,
  lines,
  gap = 8,
  style
}) {
  const one = (w, k) => /*#__PURE__*/React.createElement("span", {
    key: k,
    style: {
      display: 'block',
      width: circle ? height : w,
      height,
      borderRadius: circle ? '50%' : radius,
      background: 'linear-gradient(90deg,var(--grey-100) 0%,var(--grey-50) 50%,var(--grey-100) 100%)',
      backgroundSize: '200% 100%',
      animation: 'dbf-shimmer 1.4s linear infinite',
      ...style
    }
  });
  if (lines) return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap
    }
  }, Array.from({
    length: lines
  }).map((_, i) => one(i === lines - 1 ? '60%' : width, i)));
  return one(width);
}
Object.assign(__ds_scope, { Skeleton });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Skeleton.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Spinner.jsx
try { (() => {
function Spinner({
  size = 20,
  color = 'var(--grey-900)',
  label,
  style
}) {
  return /*#__PURE__*/React.createElement("span", {
    role: "status",
    "aria-label": label || 'Loading',
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 10,
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: size,
      height: size,
      borderRadius: '50%',
      border: Math.max(2, size / 10) + 'px solid var(--grey-200)',
      borderTopColor: color,
      animation: 'dbf-spin .8s linear infinite'
    }
  }), label);
}
Object.assign(__ds_scope, { Spinner });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Spinner.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Toast.jsx
try { (() => {
const IC = {
  success: ['circle-check', 'var(--green-600)'],
  error: ['circle-alert', 'var(--red-500, #F26B5E)'],
  warning: ['triangle-alert', '#F5B547'],
  info: ['info', 'var(--white)'],
  offline: ['wifi-off', 'var(--white)']
};
function Toast({
  tone = 'success',
  title,
  message,
  action,
  onAction,
  onClose,
  style
}) {
  const ic = IC[tone] || IC.info;
  return /*#__PURE__*/React.createElement("div", {
    role: "status",
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      width: '100%',
      maxWidth: 380,
      padding: '12px 12px 12px 14px',
      background: 'var(--grey-900)',
      color: 'var(--white)',
      borderRadius: 14,
      boxShadow: 'var(--shadow-modal)',
      animation: 'dbf-rise var(--dur-slow) var(--ease-out)',
      ...style
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: ic[0],
    size: 18,
    color: tone === 'success' ? '#4ADE80' : ic[1],
    style: {
      marginTop: 1
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 14px/1.35 var(--font-sans)'
    }
  }, title), message ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'rgba(255,255,255,.64)'
    }
  }, message) : null), action ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onAction,
    style: {
      border: 'none',
      background: 'none',
      color: 'var(--white)',
      font: '600 13px/20px var(--font-sans)',
      cursor: 'pointer',
      padding: '0 4px'
    }
  }, action) : null, onClose ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Dismiss",
    onClick: onClose,
    style: {
      border: 'none',
      background: 'none',
      color: 'rgba(255,255,255,.5)',
      cursor: 'pointer',
      padding: 2,
      display: 'flex'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "x",
    size: 16
  })) : null);
}
Object.assign(__ds_scope, { Toast });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Toast.jsx", error: String((e && e.message) || e) }); }

// components/forms/Field.jsx
try { (() => {
function Field({
  label,
  hint,
  error,
  success,
  children,
  htmlFor,
  style
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      ...style
    }
  }, label ? /*#__PURE__*/React.createElement("label", {
    htmlFor: htmlFor,
    style: {
      font: '500 13px/1.3 var(--font-sans)',
      color: 'var(--text-primary)'
    }
  }, label) : null, children, error ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--status-danger)'
    }
  }, error) : success ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--status-success)'
    }
  }, success) : hint ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--text-tertiary)'
    }
  }, hint) : null);
}
Object.assign(__ds_scope, { Field });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Field.jsx", error: String((e && e.message) || e) }); }

// components/forms/DatePicker.jsx
try { (() => {
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function parse(v) {
  if (!v) return null;
  const [y, m, d] = v.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function iso(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function DatePicker({
  label,
  hint,
  error,
  value,
  onChange,
  placeholder = 'Select date',
  open: openProp,
  inline = false,
  style
}) {
  const sel = parse(value);
  const [open, setOpen] = React.useState(!!openProp);
  const base = sel || new Date();
  const [view, setView] = React.useState({
    y: base.getFullYear(),
    m: base.getMonth()
  });
  const first = new Date(view.y, view.m, 1);
  const start = (first.getDay() + 6) % 7;
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < start; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  const nav = dx => {
    let m = view.m + dx,
      y = view.y;
    if (m < 0) {
      m = 11;
      y--;
    }
    if (m > 11) {
      m = 0;
      y++;
    }
    setView({
      y,
      m
    });
  };
  const cal = /*#__PURE__*/React.createElement("div", {
    style: {
      width: 280,
      padding: 14,
      background: 'var(--white)',
      border: '1px solid var(--grey-200)',
      borderRadius: 'var(--menu-r, 14px)',
      boxShadow: inline ? 'none' : 'var(--shadow-pop)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 14px/1 var(--font-sans)'
    }
  }, M[view.m], " ", view.y), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      gap: 2
    }
  }, [-1, 1].map(dx => /*#__PURE__*/React.createElement("button", {
    key: dx,
    type: "button",
    onClick: () => nav(dx),
    style: {
      width: 28,
      height: 28,
      border: 'none',
      borderRadius: 8,
      background: 'transparent',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: dx < 0 ? 'chevron-left' : 'chevron-right',
    size: 16
  }))))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(7,1fr)',
      gap: 2
    }
  }, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      textAlign: 'center',
      font: '500 11px/24px var(--font-sans)',
      color: 'var(--grey-500)'
    }
  }, d)), cells.map((d, i) => {
    if (!d) return /*#__PURE__*/React.createElement("span", {
      key: i
    });
    const a = sel && sel.getDate() === d && sel.getMonth() === view.m && sel.getFullYear() === view.y;
    const __now = new Date();
    const today = view.y === __now.getFullYear() && view.m === __now.getMonth() && d === __now.getDate();
    return /*#__PURE__*/React.createElement("button", {
      key: i,
      type: "button",
      onClick: () => {
        onChange && onChange(iso(new Date(view.y, view.m, d)));
        setOpen(false);
      },
      style: {
        height: 34,
        border: 'none',
        borderRadius: 8,
        cursor: 'pointer',
        background: a ? 'var(--grey-900)' : 'transparent',
        color: a ? 'var(--white)' : 'var(--text-primary)',
        font: (today ? '600' : '400') + ' 13px/1 var(--font-sans)',
        boxShadow: today && !a ? 'inset 0 0 0 1px var(--grey-300)' : 'none',
        fontVariantNumeric: 'tabular-nums'
      }
    }, d);
  })));
  if (inline) return cal;
  return /*#__PURE__*/React.createElement(__ds_scope.Field, {
    label: label,
    hint: hint,
    error: error,
    style: {
      position: 'relative',
      ...style
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setOpen(!open),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      height: 40,
      padding: '0 12px',
      background: 'var(--white)',
      border: '1px solid ' + (open ? 'var(--grey-900)' : error ? 'var(--status-danger)' : 'var(--grey-200)'),
      borderRadius: 10,
      cursor: 'pointer',
      font: '400 14px/1 var(--font-sans)',
      color: sel ? 'var(--text-primary)' : 'var(--text-tertiary)',
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "calendar",
    size: 16,
    color: "var(--grey-500)"
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }, sel ? sel.getDate() + ' ' + MS[sel.getMonth()] + ' ' + sel.getFullYear() : placeholder)), open ? /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: '100%',
      marginTop: 6,
      left: 0,
      zIndex: 30
    }
  }, cal) : null);
}
Object.assign(__ds_scope, { DatePicker });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/DatePicker.jsx", error: String((e && e.message) || e) }); }

// components/forms/FileUpload.jsx
try { (() => {
function FileUpload({
  state = 'idle',
  title = 'Drop your file here or browse',
  hint = 'CSV or XLSX, up to 10 MB',
  fileName,
  fileSize,
  progress = 0,
  error,
  accept,
  onFile,
  onRemove,
  compact = false,
  style
}) {
  const [drag, setDrag] = React.useState(false);
  const inp = React.useRef(null);
  if (state === 'uploading' || state === 'done' || state === 'error') {
    const tone = state === 'error' ? 'var(--status-danger)' : 'var(--text-primary)';
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: 16,
        border: '1px solid ' + (state === 'error' ? 'var(--red-50)' : 'var(--grey-200)'),
        background: state === 'error' ? 'var(--red-50)' : 'var(--white)',
        borderRadius: 14,
        ...style
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: 40,
        height: 40,
        borderRadius: 10,
        background: state === 'error' ? 'var(--white)' : 'var(--grey-100)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }
    }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: state === 'error' ? 'file-x' : 'file-spreadsheet',
      size: 20,
      color: tone
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        gap: 8,
        font: '500 14px/1.2 var(--font-sans)'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, fileName), /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-tertiary)',
        fontWeight: 400,
        fontVariantNumeric: 'tabular-nums'
      }
    }, state === 'uploading' ? Math.round(progress) + '%' : fileSize)), state === 'uploading' ? /*#__PURE__*/React.createElement("div", {
      style: {
        height: 4,
        background: 'var(--grey-100)',
        borderRadius: 2,
        overflow: 'hidden'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: progress + '%',
        height: '100%',
        background: 'var(--grey-900)',
        transition: 'width var(--dur-base) linear'
      }
    })) : /*#__PURE__*/React.createElement("span", {
      style: {
        font: 'var(--type-caption)',
        color: state === 'error' ? 'var(--status-danger)' : 'var(--status-success)'
      }
    }, state === 'error' ? error || 'This file could not be read.' : 'Uploaded')), onRemove ? /*#__PURE__*/React.createElement("button", {
      type: "button",
      "aria-label": "Remove file",
      onClick: onRemove,
      style: {
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        padding: 6,
        display: 'flex',
        color: 'var(--grey-500)'
      }
    }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: "x",
      size: 16
    })) : null);
  }
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => inp.current && inp.current.click(),
    onDragOver: e => {
      e.preventDefault();
      setDrag(true);
    },
    onDragLeave: () => setDrag(false),
    onDrop: e => {
      e.preventDefault();
      setDrag(false);
      const f = e.dataTransfer.files[0];
      f && onFile && onFile(f);
    },
    style: {
      display: 'flex',
      flexDirection: compact ? 'row' : 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: compact ? 12 : 10,
      padding: compact ? 16 : '36px 24px',
      textAlign: compact ? 'left' : 'center',
      border: '1.5px dashed ' + (drag ? 'var(--grey-900)' : 'var(--grey-300)'),
      background: drag ? 'var(--grey-50)' : 'var(--white)',
      borderRadius: 16,
      cursor: 'pointer',
      transition: 'all var(--dur-fast) var(--ease-out)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("input", {
    ref: inp,
    type: "file",
    accept: accept,
    style: {
      display: 'none'
    },
    onChange: e => {
      const f = e.target.files[0];
      f && onFile && onFile(f);
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 44,
      height: 44,
      borderRadius: 12,
      background: 'var(--grey-100)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "upload",
    size: 20
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 14px/1.3 var(--font-sans)'
    }
  }, title), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--text-tertiary)'
    }
  }, hint)));
}
Object.assign(__ds_scope, { FileUpload });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/FileUpload.jsx", error: String((e && e.message) || e) }); }

// components/forms/FilterChip.jsx
try { (() => {
function FilterChip({
  label,
  active = false,
  count,
  icon,
  dropdown = false,
  onRemove,
  onClick,
  style
}) {
  const [h, setH] = React.useState(false);
  return /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClick,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false),
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      height: 32,
      padding: '0 12px',
      borderRadius: 'var(--chip-r, var(--radius-pill))',
      border: '1px solid ' + (active ? 'var(--grey-900)' : 'var(--grey-200)'),
      background: active ? 'var(--grey-900)' : h ? 'var(--grey-50)' : 'var(--white)',
      color: active ? 'var(--white)' : 'var(--grey-800)',
      font: '500 13px/1 var(--font-sans)',
      cursor: 'pointer',
      whiteSpace: 'nowrap',
      transition: 'background var(--dur-fast) var(--ease-out)',
      ...style
    }
  }, icon ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 14
  }) : null, label, count != null ? /*#__PURE__*/React.createElement("span", {
    style: {
      opacity: .6,
      fontVariantNumeric: 'tabular-nums'
    }
  }, count) : null, dropdown ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevron-down",
    size: 14
  }) : null, onRemove ? /*#__PURE__*/React.createElement("span", {
    role: "button",
    "aria-label": "Remove filter",
    onClick: e => {
      e.stopPropagation();
      onRemove();
    },
    style: {
      display: 'inline-flex',
      marginRight: -4
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "x",
    size: 14
  })) : null);
}
Object.assign(__ds_scope, { FilterChip });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/FilterChip.jsx", error: String((e && e.message) || e) }); }

// components/forms/Input.jsx
try { (() => {
const H = {
  sm: 32,
  md: 40,
  lg: 48,
  xl: 56
};
function Input({
  label,
  hint,
  error,
  success,
  icon,
  suffix,
  size = 'md',
  value,
  defaultValue,
  onChange,
  placeholder,
  type = 'text',
  disabled = false,
  readOnly = false,
  id,
  name,
  inputMode,
  maxLength,
  autoFocus,
  style,
  inputStyle
}) {
  const [f, setF] = React.useState(false);
  const bd = error ? 'var(--status-danger)' : f ? 'var(--grey-900)' : 'var(--grey-200)';
  return /*#__PURE__*/React.createElement(__ds_scope.Field, {
    label: label,
    hint: hint,
    error: error,
    success: success,
    htmlFor: id,
    style: style
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      height: H[size] || 40,
      padding: '0 12px',
      background: disabled ? 'var(--grey-50)' : 'var(--white)',
      border: '1px solid ' + bd,
      borderRadius: 'var(--ctl-r, 10px)',
      boxShadow: f ? error ? '0 0 0 3px rgba(211,39,27,.12)' : 'var(--ring-focus)' : 'none',
      transition: 'box-shadow var(--dur-fast) var(--ease-out),border-color var(--dur-fast) var(--ease-out)'
    }
  }, icon ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 16,
    color: "var(--grey-500)"
  }) : null, /*#__PURE__*/React.createElement("input", {
    id: id,
    name: name,
    type: type,
    value: value,
    defaultValue: defaultValue,
    onChange: e => onChange && onChange(e.target.value, e),
    placeholder: placeholder,
    disabled: disabled,
    readOnly: readOnly,
    inputMode: inputMode,
    maxLength: maxLength,
    autoFocus: autoFocus,
    onFocus: () => setF(true),
    onBlur: () => setF(false),
    style: {
      flex: 1,
      minWidth: 0,
      height: '100%',
      border: 'none',
      outline: 'none',
      background: 'transparent',
      font: '400 ' + (size === 'lg' || size === 'xl' ? 16 : 14) + 'px/1 var(--font-sans)',
      color: 'var(--text-primary)',
      ...inputStyle
    }
  }), suffix ? /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--grey-500)',
      font: 'var(--type-body-s)',
      display: 'inline-flex'
    }
  }, suffix) : null, error ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "circle-alert",
    size: 16,
    color: "var(--status-danger)"
  }) : success ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "circle-check",
    size: 16,
    color: "var(--status-success)"
  }) : null));
}
Object.assign(__ds_scope, { Input });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Input.jsx", error: String((e && e.message) || e) }); }

// components/forms/OTPInput.jsx
try { (() => {
function OTPInput({
  length = 6,
  value = '',
  onChange,
  state = 'default',
  autoFocus = false,
  disabled = false,
  size = 'lg',
  style
}) {
  const refs = React.useRef([]);
  const [fi, setFi] = React.useState(-1);
  const digits = Array.from({
    length
  }, (_, i) => value[i] || '');
  const set = (i, d) => {
    const arr = digits.slice();
    arr[i] = d;
    const v = arr.join('').slice(0, length);
    onChange && onChange(v);
  };
  React.useEffect(() => {
    if (autoFocus && refs.current[0]) refs.current[0].focus();
  }, []);
  const w = size === 'md' ? 44 : 52,
    h = size === 'md' ? 52 : 60;
  const bdc = state === 'error' ? 'var(--status-danger)' : state === 'success' ? 'var(--status-success)' : null;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      ...style
    },
    role: "group",
    "aria-label": "One-time password"
  }, digits.map((d, i) => {
    const f = fi === i;
    return /*#__PURE__*/React.createElement("input", {
      key: i,
      ref: el => refs.current[i] = el,
      value: d,
      disabled: disabled,
      inputMode: "numeric",
      autoComplete: i === 0 ? 'one-time-code' : 'off',
      maxLength: 1,
      "aria-label": 'Digit ' + (i + 1),
      onFocus: () => setFi(i),
      onBlur: () => setFi(-1),
      onPaste: e => {
        e.preventDefault();
        const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
        onChange && onChange(t);
        const n = Math.min(t.length, length - 1);
        refs.current[n] && refs.current[n].focus();
      },
      onKeyDown: e => {
        if (e.key === 'Backspace' && !d && i > 0) {
          refs.current[i - 1].focus();
          set(i - 1, '');
        }
        if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1].focus();
        if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1].focus();
      },
      onChange: e => {
        const x = e.target.value.replace(/\D/g, '').slice(-1);
        set(i, x);
        if (x && i < length - 1) refs.current[i + 1].focus();
      },
      style: {
        width: w,
        height: h,
        textAlign: 'center',
        font: '600 24px/1 var(--font-display)',
        fontVariantNumeric: 'tabular-nums',
        color: state === 'error' ? 'var(--status-danger)' : 'var(--text-primary)',
        background: d ? 'var(--white)' : 'var(--grey-50)',
        border: '1px solid ' + (bdc || (f ? 'var(--grey-900)' : d ? 'var(--grey-300)' : 'var(--grey-200)')),
        borderRadius: 12,
        outline: 'none',
        boxShadow: f && !bdc ? 'var(--ring-focus)' : 'none',
        transition: 'border-color var(--dur-fast) var(--ease-out),box-shadow var(--dur-fast) var(--ease-out)',
        animation: state === 'error' ? 'none' : undefined
      }
    });
  }));
}
Object.assign(__ds_scope, { OTPInput });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/OTPInput.jsx", error: String((e && e.message) || e) }); }

// components/forms/PhoneInput.jsx
try { (() => {
const COUNTRIES = [{
  code: 'IN',
  dial: '+91',
  name: 'India',
  len: 10
}, {
  code: 'AE',
  dial: '+971',
  name: 'United Arab Emirates',
  len: 9
}, {
  code: 'US',
  dial: '+1',
  name: 'United States',
  len: 10
}, {
  code: 'GB',
  dial: '+44',
  name: 'United Kingdom',
  len: 10
}, {
  code: 'SG',
  dial: '+65',
  name: 'Singapore',
  len: 8
}];
function fmt(d, c) {
  if (c === 'IN' && d.length > 5) return d.slice(0, 5) + ' ' + d.slice(5);
  return d;
}
function PhoneInput({
  label = 'Mobile number',
  hint,
  error,
  value = '',
  onChange,
  country = 'IN',
  onCountryChange,
  size = 'lg',
  disabled = false,
  autoFocus,
  style
}) {
  const [f, setF] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const c = COUNTRIES.find(x => x.code === country) || COUNTRIES[0];
  const H = {
    md: 40,
    lg: 48,
    xl: 56
  }[size] || 48;
  return /*#__PURE__*/React.createElement(__ds_scope.Field, {
    label: label,
    hint: hint,
    error: error,
    style: {
      position: 'relative',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'stretch',
      height: H,
      background: 'var(--white)',
      border: '1px solid ' + (error ? 'var(--status-danger)' : f ? 'var(--grey-900)' : 'var(--grey-200)'),
      borderRadius: 'var(--ctl-r2, 12px)',
      boxShadow: f ? 'var(--ring-focus)' : 'none',
      transition: 'box-shadow var(--dur-fast) var(--ease-out)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: disabled,
    onClick: () => setOpen(!open),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '0 10px 0 14px',
      border: 'none',
      borderRight: '1px solid var(--grey-200)',
      background: 'transparent',
      cursor: 'pointer',
      font: '500 15px/1 var(--font-sans)',
      color: 'var(--text-primary)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 11px/1 var(--font-sans)',
      color: 'var(--grey-500)',
      letterSpacing: '.04em'
    }
  }, c.code), c.dial, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevron-down",
    size: 14,
    color: "var(--grey-500)"
  })), /*#__PURE__*/React.createElement("input", {
    type: "tel",
    inputMode: "numeric",
    autoComplete: "tel-national",
    autoFocus: autoFocus,
    disabled: disabled,
    value: fmt(value, c.code),
    placeholder: c.code === 'IN' ? '98480 12345' : 'Phone number',
    onFocus: () => setF(true),
    onBlur: () => setF(false),
    onChange: e => {
      const d = e.target.value.replace(/\D/g, '').slice(0, c.len);
      onChange && onChange(d);
    },
    style: {
      flex: 1,
      minWidth: 0,
      padding: '0 14px',
      border: 'none',
      outline: 'none',
      background: 'transparent',
      font: '500 ' + (size === 'md' ? 15 : 17) + 'px/1 var(--font-sans)',
      letterSpacing: '.01em',
      color: 'var(--text-primary)',
      fontVariantNumeric: 'tabular-nums'
    }
  })), open ? /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: (label ? 26 : 0) + H + 6,
      left: 0,
      zIndex: 20,
      width: 260,
      padding: 6,
      background: 'var(--white)',
      border: '1px solid var(--grey-200)',
      borderRadius: 'var(--ctl-r2, 12px)',
      boxShadow: 'var(--shadow-pop)'
    }
  }, COUNTRIES.map(x => /*#__PURE__*/React.createElement("button", {
    key: x.code,
    type: "button",
    onClick: () => {
      setOpen(false);
      onCountryChange && onCountryChange(x.code);
    },
    style: {
      display: 'flex',
      width: '100%',
      alignItems: 'center',
      gap: 10,
      height: 36,
      padding: '0 10px',
      border: 'none',
      borderRadius: 8,
      background: x.code === c.code ? 'var(--grey-100)' : 'transparent',
      cursor: 'pointer',
      font: '400 14px/1 var(--font-sans)',
      color: 'var(--text-primary)',
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }, x.name), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--grey-500)'
    }
  }, x.dial)))) : null);
}
Object.assign(__ds_scope, { PhoneInput });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/PhoneInput.jsx", error: String((e && e.message) || e) }); }

// components/forms/ResendTimer.jsx
try { (() => {
function ResendTimer({
  seconds = 30,
  onResend,
  label = 'Resend OTP',
  style
}) {
  const [t, setT] = React.useState(seconds);
  React.useEffect(() => {
    if (t <= 0) return;
    const id = setTimeout(() => setT(t - 1), 1000);
    return () => clearTimeout(id);
  }, [t]);
  const mm = String(Math.floor(t / 60)).padStart(1, '0') + ':' + String(t % 60).padStart(2, '0');
  return /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-secondary)',
      ...style
    }
  }, t > 0 ? /*#__PURE__*/React.createElement("span", null, "Resend code in ", /*#__PURE__*/React.createElement("span", {
    style: {
      fontVariantNumeric: 'tabular-nums',
      color: 'var(--text-primary)',
      fontWeight: 500
    }
  }, mm)) : /*#__PURE__*/React.createElement("span", null, "Didn\u2019t get it? ", /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      setT(seconds);
      onResend && onResend();
    },
    style: {
      border: 'none',
      background: 'none',
      padding: 0,
      cursor: 'pointer',
      font: '500 13px/1 var(--font-sans)',
      color: 'var(--grey-900)',
      textDecoration: 'underline',
      textUnderlineOffset: 3
    }
  }, label)));
}
Object.assign(__ds_scope, { ResendTimer });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/ResendTimer.jsx", error: String((e && e.message) || e) }); }

// components/forms/SearchInput.jsx
try { (() => {
function SearchInput({
  value,
  onChange,
  placeholder = 'Search',
  shortcut,
  size = 'md',
  onFocus,
  style
}) {
  const [f, setF] = React.useState(false);
  const h = {
    sm: 32,
    md: 36,
    lg: 44
  }[size] || 36;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      height: h,
      padding: '0 10px 0 12px',
      background: f ? 'var(--white)' : 'var(--grey-100)',
      border: '1px solid ' + (f ? 'var(--grey-300)' : 'transparent'),
      borderRadius: 'var(--ctl-r, 10px)',
      boxShadow: f ? 'var(--ring-focus)' : 'none',
      transition: 'all var(--dur-fast) var(--ease-out)',
      ...style
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "search",
    size: 16,
    color: "var(--grey-500)"
  }), /*#__PURE__*/React.createElement("input", {
    value: value,
    onChange: e => onChange && onChange(e.target.value),
    placeholder: placeholder,
    onFocus: e => {
      setF(true);
      onFocus && onFocus(e);
    },
    onBlur: () => setF(false),
    style: {
      flex: 1,
      minWidth: 0,
      border: 'none',
      outline: 'none',
      background: 'transparent',
      font: '400 14px/1 var(--font-sans)',
      color: 'var(--text-primary)'
    }
  }), value ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Clear",
    onClick: () => onChange && onChange(''),
    style: {
      display: 'flex',
      border: 'none',
      background: 'none',
      padding: 0,
      cursor: 'pointer',
      color: 'var(--grey-500)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "x",
    size: 14
  })) : shortcut ? /*#__PURE__*/React.createElement("kbd", {
    style: {
      font: '500 11px/1 var(--font-sans)',
      color: 'var(--grey-500)',
      padding: '3px 6px',
      border: '1px solid var(--grey-300)',
      borderRadius: 5,
      background: 'var(--white)'
    }
  }, shortcut) : null);
}
Object.assign(__ds_scope, { SearchInput });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/SearchInput.jsx", error: String((e && e.message) || e) }); }

// components/forms/Select.jsx
try { (() => {
function Select({
  label,
  hint,
  error,
  options = [],
  value,
  onChange,
  placeholder = 'Select',
  size = 'md',
  disabled = false,
  style,
  menuWidth
}) {
  const [open, setOpenRaw] = React.useState(false);
  const [place, setPlace] = React.useState({ up: false, max: 280 });
  const ref = React.useRef(null);
  const setOpen = v => {
    if (v && ref.current) {
      const r = ref.current.getBoundingClientRect();
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const below = vh - r.bottom - 12, above = r.top - 12;
      const up = below < 220 && above > below;
      setPlace({ up, max: Math.max(140, Math.min(280, (up ? above : below) - 8)) });
    }
    setOpenRaw(v);
  };
  React.useEffect(() => {
    const h = e => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const opts = options.map(o => typeof o === 'string' ? {
    value: o,
    label: o
  } : o);
  const cur = opts.find(o => o.value === value);
  const H = {
    sm: 32,
    md: 40,
    lg: 48
  }[size] || 40;
  return /*#__PURE__*/React.createElement(__ds_scope.Field, {
    label: label,
    hint: hint,
    error: error,
    style: style
  }, /*#__PURE__*/React.createElement("div", {
    ref: ref,
    style: {
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: disabled,
    onClick: () => setOpen(!open),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      width: '100%',
      height: H,
      padding: '0 12px',
      background: disabled ? 'var(--grey-50)' : 'var(--white)',
      border: '1px solid ' + (error ? 'var(--status-danger)' : open ? 'var(--grey-900)' : 'var(--grey-200)'),
      borderRadius: 'var(--ctl-r, 10px)',
      boxShadow: open ? 'var(--ring-focus)' : 'none',
      cursor: 'pointer',
      font: '400 14px/1 var(--font-sans)',
      color: cur ? 'var(--text-primary)' : 'var(--text-tertiary)',
      textAlign: 'left'
    }
  }, cur && cur.icon ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: cur.icon,
    size: 16,
    color: "var(--grey-600)"
  }) : null, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, cur ? cur.label : placeholder), /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevron-down",
    size: 16,
    color: "var(--grey-500)",
    style: {
      transform: open ? 'rotate(180deg)' : 'none',
      transition: 'transform var(--dur-base) var(--ease-out)'
    }
  })), open ? /*#__PURE__*/React.createElement("div", {
    role: "listbox",
    style: {
      position: 'absolute',
      top: place.up ? 'auto' : H + 6,
      bottom: place.up ? H + 6 : 'auto',
      left: 0,
      zIndex: 60,
      minWidth: menuWidth || '100%',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: place.max,
      overscrollBehavior: 'contain',
      boxShadow: 'var(--shadow-lg, 0 12px 32px rgba(0,0,0,.12))',
      overflowY: 'auto',
      padding: 6,
      background: 'var(--white)',
      border: '1px solid var(--grey-200)',
      borderRadius: 'var(--menu-r, 12px)',
      boxShadow: 'var(--shadow-pop)',
      animation: 'dbf-rise var(--dur-base) var(--ease-out)'
    }
  }, opts.map(o => {
    const a = o.value === value;
    return /*#__PURE__*/React.createElement("button", {
      key: o.value,
      type: "button",
      role: "option",
      "aria-selected": a,
      onClick: () => {
        onChange && onChange(o.value);
        setOpen(false);
      },
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        width: '100%',
        minHeight: 36,
        padding: '8px 10px',
        border: 'none',
        borderRadius: 8,
        background: a ? 'var(--grey-100)' : 'transparent',
        cursor: 'pointer',
        textAlign: 'left',
        color: 'var(--text-primary)'
      },
      onMouseEnter: e => {
        if (!a) e.currentTarget.style.background = 'var(--grey-50)';
      },
      onMouseLeave: e => {
        if (!a) e.currentTarget.style.background = 'transparent';
      }
    }, o.icon ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: o.icon,
      size: 16,
      color: "var(--grey-600)"
    }) : null, /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 2
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        font: '400 14px/1.2 var(--font-sans)'
      }
    }, o.label), o.description ? /*#__PURE__*/React.createElement("span", {
      style: {
        font: 'var(--type-caption)',
        color: 'var(--text-tertiary)'
      }
    }, o.description) : null), a ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: "check",
      size: 16
    }) : null);
  })) : null));
}
Object.assign(__ds_scope, { Select });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Select.jsx", error: String((e && e.message) || e) }); }

// components/forms/Textarea.jsx
try { (() => {
function Textarea({
  label,
  hint,
  error,
  value,
  onChange,
  placeholder,
  rows = 4,
  disabled = false,
  style
}) {
  const [f, setF] = React.useState(false);
  return /*#__PURE__*/React.createElement(__ds_scope.Field, {
    label: label,
    hint: hint,
    error: error,
    style: style
  }, /*#__PURE__*/React.createElement("textarea", {
    value: value,
    onChange: e => onChange && onChange(e.target.value),
    placeholder: placeholder,
    rows: rows,
    disabled: disabled,
    onFocus: () => setF(true),
    onBlur: () => setF(false),
    style: {
      resize: 'vertical',
      padding: '10px 12px',
      border: '1px solid ' + (error ? 'var(--status-danger)' : f ? 'var(--grey-900)' : 'var(--grey-200)'),
      borderRadius: 'var(--ctl-r, 10px)',
      boxShadow: f ? 'var(--ring-focus)' : 'none',
      outline: 'none',
      font: '400 14px/1.5 var(--font-sans)',
      color: 'var(--text-primary)',
      background: 'var(--white)'
    }
  }));
}
Object.assign(__ds_scope, { Textarea });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Textarea.jsx", error: String((e && e.message) || e) }); }

// components/navigation/ListRow.jsx
try { (() => {
/** Settings / "More" list row with icon, label, value and chevron. */
function ListRow({
  icon,
  label,
  description,
  value,
  trailing,
  onClick,
  danger = false,
  chevron = true,
  locked = false,
  style
}) {
  const [h, setH] = React.useState(false);
  return /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClick,
    disabled: locked,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      width: '100%',
      minHeight: 52,
      padding: '10px 16px',
      border: 'none',
      background: h && onClick ? 'var(--grey-50)' : 'transparent',
      cursor: onClick && !locked ? 'pointer' : 'default',
      textAlign: 'left',
      color: danger ? 'var(--red-600)' : 'var(--text-primary)',
      opacity: locked ? .5 : 1,
      ...style
    }
  }, icon ? /*#__PURE__*/React.createElement("span", {
    style: {
      width: 32,
      height: 32,
      flex: 'none',
      borderRadius: 9,
      background: danger ? 'var(--red-50)' : 'var(--grey-100)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 17,
    color: danger ? 'var(--red-600)' : 'var(--grey-800)'
  })) : null, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 15px/1.25 var(--font-sans)'
    }
  }, label), description ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-s)',
      color: 'var(--text-tertiary)'
    }
  }, description) : null), value ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 14px/1 var(--font-sans)',
      color: 'var(--text-tertiary)',
      whiteSpace: 'nowrap'
    }
  }, value) : null, trailing, locked ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "lock",
    size: 15,
    color: "var(--grey-400)"
  }) : chevron && onClick ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevron-right",
    size: 18,
    color: "var(--grey-400)"
  }) : null);
}
Object.assign(__ds_scope, { ListRow });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/ListRow.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Menu.jsx
try { (() => {
/** Anchored dropdown menu. Wraps a trigger; items may be headers, dividers or actions. */
function Menu({
  trigger,
  items = [],
  align = 'left',
  width = 240,
  open: openProp,
  onOpenChange,
  style
}) {
  const [o, setO] = React.useState(false);
  const open = openProp != null ? openProp : o;
  const [pl, setPl] = React.useState({ top: 0, left: 0, max: 420, w: width });
  const ref = React.useRef(null);
  const popRef = React.useRef(null);
  const place = () => {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const w = Math.min(width, vw - 24);
    let left = align === 'right' ? r.right - w : r.left;
    left = Math.max(12, Math.min(left, vw - w - 12));
    const below = vh - r.bottom - 18, above = r.top - 18;
    const up = below < 240 && above > below;
    const max = Math.max(160, up ? above : below);
    setPl({ up, left, w, max, top: up ? null : r.bottom + 6, bottom: up ? vh - r.top + 6 : null });
  };
  const set = v => {
    if (v) place();
    setO(v);
    onOpenChange && onOpenChange(v);
  };
  React.useEffect(() => {
    const h = e => {
      if (ref.current && ref.current.contains(e.target)) return;
      if (popRef.current && popRef.current.contains(e.target)) return;
      set(false);
    };
    document.addEventListener('mousedown', h);
    document.addEventListener('touchstart', h, { passive: true });
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('touchstart', h); };
  }, []);
  React.useEffect(() => {
    if (!open) return;
    const close = e => { if (popRef.current && e && e.target && popRef.current.contains(e.target)) return; set(false); };
    const key = e => { if (e.key === 'Escape') set(false); };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    document.addEventListener('keydown', key);
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); document.removeEventListener('keydown', key); };
  }, [open]);
  return /*#__PURE__*/React.createElement("div", {
    ref: ref,
    style: {
      position: 'relative',
      display: 'inline-flex',
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    onClick: () => set(!open),
    style: {
      display: 'inline-flex'
    }
  }, trigger), open ? window.ReactDOM.createPortal(/*#__PURE__*/React.createElement("div", {
    role: "menu",
    ref: popRef,
    style: {
      position: 'fixed',
      top: pl.top != null ? pl.top : 'auto',
      bottom: pl.bottom != null ? pl.bottom : 'auto',
      left: pl.left,
      zIndex: 1200,
      width: pl.w,
      maxWidth: 'calc(100vw - 24px)',
      maxHeight: pl.max,
      overflowY: 'auto',
      overscrollBehavior: 'contain',
      padding: 6,
      background: 'var(--white)',
      border: '1px solid var(--grey-200)',
      borderRadius: 'var(--menu-r, 12px)',
      boxShadow: 'var(--shadow-pop)',
      animation: 'dbf-rise var(--dur-base) var(--ease-out)'
    }
  }, items.map((it, i) => {
    if (it.divider) return /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        height: 1,
        background: 'var(--grey-100)',
        margin: '6px -6px'
      }
    });
    if (it.header) return /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        padding: '8px 10px 6px'
      }
    }, it.header);
    return /*#__PURE__*/React.createElement("button", {
      key: i,
      type: "button",
      role: "menuitem",
      onClick: () => {
        set(false);
        it.onClick && it.onClick();
      },
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        width: '100%',
        minHeight: 36,
        padding: '8px 10px',
        border: 'none',
        borderRadius: 8,
        background: it.active ? 'var(--grey-100)' : 'transparent',
        cursor: 'pointer',
        textAlign: 'left',
        color: it.danger ? 'var(--red-600)' : 'var(--text-primary)'
      },
      onMouseEnter: e => e.currentTarget.style.background = 'var(--grey-50)',
      onMouseLeave: e => e.currentTarget.style.background = it.active ? 'var(--grey-100)' : 'transparent'
    }, it.icon ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: it.icon,
      size: 16,
      color: it.danger ? 'var(--red-600)' : 'var(--grey-600)'
    }) : null, /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 2
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        font: '400 14px/1.2 var(--font-sans)'
      }
    }, it.label), it.description ? /*#__PURE__*/React.createElement("span", {
      style: {
        font: 'var(--type-caption)',
        color: 'var(--text-tertiary)'
      }
    }, it.description) : null), it.active ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: "check",
      size: 16
    }) : it.shortcut ? /*#__PURE__*/React.createElement("span", {
      style: {
        font: 'var(--type-caption)',
        color: 'var(--text-tertiary)'
      }
    }, it.shortcut) : null);
  })), document.body) : null);
}
Object.assign(__ds_scope, { Menu });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Menu.jsx", error: String((e && e.message) || e) }); }

// components/navigation/BranchSwitcher.jsx
try { (() => {
function BranchSwitcher({
  gymName,
  branches = [],
  value,
  onChange,
  compact = false,
  style
}) {
  const cur = branches.find(b => b.id === value) || branches[0] || {};
  const trigger = /*#__PURE__*/React.createElement("button", {
    type: "button",
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      height: 40,
      padding: '0 10px 0 6px',
      border: '1px solid var(--grey-200)',
      borderRadius: 10,
      background: 'var(--white)',
      cursor: 'pointer',
      textAlign: 'left',
      maxWidth: compact ? 220 : 280,
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: { flex: 'none', display: 'flex' }
  }, /*#__PURE__*/React.createElement(__ds_scope.Avatar, {
    name: gymName,
    size: 28,
    square: true
  })), /*#__PURE__*/React.createElement("span", {
    title: [gymName, cur.name].filter(Boolean).join(' · '),
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      minWidth: 0,
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 13px/1.2 var(--font-sans)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, gymName), cur.name ? /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 12px/1.2 var(--font-sans)',
      color: 'var(--text-tertiary)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, cur.name) : null), /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevrons-up-down",
    size: 14,
    color: "var(--grey-500)",
    style: { flex: 'none' }
  }));
  return /*#__PURE__*/React.createElement(__ds_scope.Menu, {
    trigger: trigger,
    width: 280,
    items: [{
      header: /*#__PURE__*/React.createElement("span", {
        style: {
          font: 'var(--type-overline)',
          letterSpacing: 'var(--tracking-overline)',
          textTransform: 'uppercase',
          color: 'var(--text-tertiary)'
        }
      }, "Branches you can access")
    }, ...branches.map(b => ({
      label: b.name,
      description: b.area,
      icon: 'map-pin',
      active: b.id === cur.id,
      onClick: () => onChange && onChange(b.id)
    }))]
  });
}
Object.assign(__ds_scope, { BranchSwitcher });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/BranchSwitcher.jsx", error: String((e && e.message) || e) }); }

// components/navigation/NavBar.jsx
try { (() => {
/** Mobile screen header. large=true shows an iOS-style large title row. */
function NavBar({
  title,
  subtitle,
  large = false,
  onBack,
  backLabel,
  trailing,
  leading,
  transparent = false,
  style
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: transparent ? 'transparent' : 'var(--white)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 44,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '0 8px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      minWidth: 0
    }
  }, onBack ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onBack,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 2,
      height: 44,
      padding: '0 8px 0 2px',
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      color: 'var(--grey-900)',
      font: '400 16px/1 var(--font-sans)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevron-left",
    size: 24
  }), backLabel) : leading), !large ? /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 2,
      textAlign: 'center',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: '600 16px/1.2 var(--font-sans)',
      letterSpacing: '-0.01em',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, title), subtitle ? /*#__PURE__*/React.createElement("div", {
    style: {
      font: '400 12px/1.2 var(--font-sans)',
      color: 'var(--text-tertiary)'
    }
  }, subtitle) : null) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 2
    }
  }, trailing)), large ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '2px 20px 10px'
    }
  }, subtitle ? /*#__PURE__*/React.createElement("div", {
    style: {
      font: '500 13px/1.2 var(--font-sans)',
      color: 'var(--text-tertiary)',
      marginBottom: 4
    }
  }, subtitle) : null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      font: '700 var(--large-title, 32px)/1.1 var(--font-display)',
      letterSpacing: '-0.015em'
    }
  }, title)) : null);
}
Object.assign(__ds_scope, { NavBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/NavBar.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Sidebar.jsx
try { (() => {
function Sidebar({
  items = [],
  value,
  onChange,
  header,
  footer,
  collapsed = false,
  width = 248,
  style
}) {
  return /*#__PURE__*/React.createElement("aside", {
    style: {
      width: collapsed ? 68 : width,
      flex: 'none',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--sidebar-bg, var(--grey-25))',
      backdropFilter: 'var(--bar-blur, none)',
      WebkitBackdropFilter: 'var(--bar-blur, none)',
      borderRight: '1px solid var(--glass-edge, var(--border-default))',
      transition: 'width var(--dur-base) var(--ease-out)',
      ...style
    }
  }, header ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: collapsed ? '16px 12px' : '16px 16px 8px'
    }
  }, header) : null, /*#__PURE__*/React.createElement("nav", {
    style: {
      flex: 1,
      overflowY: 'auto',
      padding: collapsed ? '8px 12px' : '8px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: 1
    }
  }, items.map((it, i) => {
    if (it.section) return collapsed ? /*#__PURE__*/React.createElement("span", {
      key: i,
      style: {
        height: 1,
        background: 'var(--border-default)',
        margin: '10px 6px'
      }
    }) : /*#__PURE__*/React.createElement("span", {
      key: i,
      style: {
        padding: '16px 10px 6px',
        font: 'var(--type-overline)',
        letterSpacing: 'var(--tracking-overline)',
        textTransform: 'uppercase',
        color: 'var(--text-tertiary)'
      }
    }, it.section);
    const a = it.id === value;
    return /*#__PURE__*/React.createElement("button", {
      key: it.id,
      type: "button",
      title: collapsed ? it.label : undefined,
      disabled: it.locked,
      onClick: () => onChange && onChange(it.id),
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        height: 34,
        padding: collapsed ? 0 : '0 10px',
        justifyContent: collapsed ? 'center' : 'flex-start',
        border: 'none',
        borderRadius: 8,
        cursor: it.locked ? 'default' : 'pointer',
        background: a ? 'var(--white)' : 'transparent',
        boxShadow: a ? '0 0 0 1px var(--grey-200),0 1px 2px rgba(0,0,0,.04)' : 'none',
        color: it.locked ? 'var(--grey-400)' : a ? 'var(--grey-900)' : 'var(--grey-700)',
        font: (a ? '500' : '400') + ' 14px/1 var(--font-sans)',
        textAlign: 'left',
        transition: 'background var(--dur-fast) var(--ease-out)'
      },
      onMouseEnter: e => {
        if (!a && !it.locked) e.currentTarget.style.background = 'var(--grey-100)';
      },
      onMouseLeave: e => {
        if (!a) e.currentTarget.style.background = 'transparent';
      }
    }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: it.icon,
      size: 17,
      color: a ? 'var(--grey-900)' : it.locked ? 'var(--grey-300)' : 'var(--grey-500)'
    }), !collapsed ? /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1
      }
    }, it.label) : null, !collapsed && it.locked ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: "lock",
      size: 13,
      color: "var(--grey-400)"
    }) : null, !collapsed && it.badge != null ? /*#__PURE__*/React.createElement("span", {
      style: {
        minWidth: 20,
        height: 18,
        padding: '0 6px',
        borderRadius: 9,
        background: a ? 'var(--grey-900)' : 'var(--grey-200)',
        color: a ? 'var(--white)' : 'var(--grey-700)',
        font: '500 11px/18px var(--font-sans)',
        textAlign: 'center',
        fontVariantNumeric: 'tabular-nums'
      }
    }, it.badge) : null);
  })), footer ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 12,
      borderTop: '1px solid var(--border-default)'
    }
  }, footer) : null);
}
Object.assign(__ds_scope, { Sidebar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Sidebar.jsx", error: String((e && e.message) || e) }); }

// components/navigation/SiteHeader.jsx
try { (() => {
/** Apple-style translucent marketing header. Collapses to a menu under 860px. */
function SiteHeader({
  links = [],
  active,
  onNavigate,
  actions,
  tone = 'light',
  sticky = true,
  style
}) {
  const [open, setOpen] = React.useState(false);
  const [w, setW] = React.useState(typeof window !== 'undefined' ? window.innerWidth : 1200);
  React.useEffect(() => {
    const r = () => setW(window.innerWidth);
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);
  const dark = tone === 'dark';
  const narrow = w < 860;
  const fg = dark ? 'var(--white)' : 'var(--grey-900)';
  return /*#__PURE__*/React.createElement("header", {
    style: {
      position: sticky ? 'sticky' : 'relative',
      top: 0,
      zIndex: 50,
      background: dark ? 'rgba(0,0,0,.72)' : 'var(--surface-glass)',
      backdropFilter: 'var(--blur-glass)',
      WebkitBackdropFilter: 'var(--blur-glass)',
      borderBottom: '1px solid ' + (dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.06)'),
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 'var(--container-max)',
      margin: '0 auto',
      padding: '0 var(--gutter)',
      height: 'var(--nav-h)',
      display: 'flex',
      alignItems: 'center',
      gap: 32
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => onNavigate && onNavigate('home'),
    style: {
      border: 'none',
      background: 'none',
      padding: 0,
      cursor: 'pointer',
      display: 'flex'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Wordmark, {
    size: 17,
    tone: dark ? 'light' : 'dark'
  })), !narrow ? /*#__PURE__*/React.createElement("nav", {
    style: {
      display: 'flex',
      gap: 28,
      flex: 1,
      justifyContent: 'center'
    }
  }, links.map(l => /*#__PURE__*/React.createElement("button", {
    key: l.id,
    type: "button",
    onClick: () => onNavigate && onNavigate(l.id),
    style: {
      border: 'none',
      background: 'none',
      padding: 0,
      cursor: 'pointer',
      font: '400 13px/1 var(--font-sans)',
      color: fg,
      opacity: active === l.id ? 1 : .72,
      transition: 'opacity var(--dur-fast)'
    },
    onMouseEnter: e => e.currentTarget.style.opacity = 1,
    onMouseLeave: e => e.currentTarget.style.opacity = active === l.id ? 1 : .72
  }, l.label))) : /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }), !narrow ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, actions) : /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Menu",
    onClick: () => setOpen(!open),
    style: {
      border: 'none',
      background: 'none',
      cursor: 'pointer',
      color: fg,
      display: 'flex',
      padding: 6
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: open ? 'x' : 'menu',
    size: 20
  }))), narrow && open ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px var(--gutter) 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      background: dark ? '#000' : 'var(--white)'
    }
  }, links.map(l => /*#__PURE__*/React.createElement("button", {
    key: l.id,
    type: "button",
    onClick: () => {
      setOpen(false);
      onNavigate && onNavigate(l.id);
    },
    style: {
      textAlign: 'left',
      border: 'none',
      background: 'none',
      padding: '14px 0',
      borderBottom: '1px solid ' + (dark ? 'rgba(255,255,255,.1)' : 'var(--grey-100)'),
      font: '500 22px/1.1 var(--font-display)',
      letterSpacing: '-0.02em',
      color: fg,
      cursor: 'pointer'
    }
  }, l.label)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 16
    }
  }, actions)) : null);
}
Object.assign(__ds_scope, { SiteHeader });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/SiteHeader.jsx", error: String((e && e.message) || e) }); }

// components/navigation/TabBar.jsx
try { (() => {
/** Mobile bottom navigation. Mark one item primary:true for the raised Scan / QR action. */
function TabBar({
  items = [],
  value,
  onChange,
  style
}) {
  return /*#__PURE__*/React.createElement("nav", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-around',
      height: 'var(--tabbar-h)',
      padding: '8px 8px 0',
      background: 'rgba(255,255,255,.88)',
      backdropFilter: 'var(--blur-glass)',
      WebkitBackdropFilter: 'var(--blur-glass)',
      borderTop: '1px solid rgba(0,0,0,.06)',
      ...style
    }
  }, items.map(it => {
    const a = it.id === value;
    if (it.primary) return /*#__PURE__*/React.createElement("button", {
      key: it.id,
      type: "button",
      "aria-label": it.label,
      onClick: () => onChange && onChange(it.id),
      style: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        padding: 0
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: 52,
        height: 40,
        borderRadius: 14,
        background: 'var(--grey-900)',
        color: 'var(--white)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }
    }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: it.icon,
      size: 22
    })));
    return /*#__PURE__*/React.createElement("button", {
      key: it.id,
      type: "button",
      onClick: () => onChange && onChange(it.id),
      style: {
        flex: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        height: 44,
        justifyContent: 'center',
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        padding: 0,
        color: a ? 'var(--grey-900)' : 'var(--grey-500)'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'relative',
        display: 'flex'
      }
    }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: it.icon,
      size: 22
    }), it.badge ? /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        top: -1,
        right: -3,
        width: 7,
        height: 7,
        borderRadius: '50%',
        background: 'var(--ember-500)'
      }
    }) : null), /*#__PURE__*/React.createElement("span", {
      style: {
        font: (a ? '600' : '500') + ' 10px/1 var(--font-sans)',
        letterSpacing: '.01em'
      }
    }, it.label));
  }));
}
Object.assign(__ds_scope, { TabBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/TabBar.jsx", error: String((e && e.message) || e) }); }

// components/navigation/TopBar.jsx
try { (() => {
function TopBar({
  left,
  center,
  right,
  style
}) {
  return /*#__PURE__*/React.createElement("header", {
    style: {
      height: 'var(--topbar-h)',
      flex: 'none',
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      padding: '0 20px',
      background: 'var(--topbar-bg, var(--white))',
      backdropFilter: 'var(--bar-blur, none)',
      WebkitBackdropFilter: 'var(--bar-blur, none)',
      borderBottom: '1px solid var(--glass-edge, var(--border-default))',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      minWidth: 0
    }
  }, left), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      justifyContent: 'center',
      minWidth: 0
    }
  }, center), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 4
    }
  }, right));
}
Object.assign(__ds_scope, { TopBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/TopBar.jsx", error: String((e && e.message) || e) }); }



__ds_ns.Avatar = __ds_scope.Avatar;
__ds_ns.Badge = __ds_scope.Badge;
__ds_ns.Button = __ds_scope.Button;
__ds_ns.Card = __ds_scope.Card;
__ds_ns.Checkbox = __ds_scope.Checkbox;
__ds_ns.Divider = __ds_scope.Divider;
__ds_ns.Icon = __ds_scope.Icon;
__ds_ns.IconButton = __ds_scope.IconButton;
__ds_ns.SegmentedControl = __ds_scope.SegmentedControl;
__ds_ns.Switch = __ds_scope.Switch;
__ds_ns.Tabs = __ds_scope.Tabs;
__ds_ns.Wordmark = __ds_scope.Wordmark;
__ds_ns.LogoMark = __ds_scope.LogoMark;
__ds_ns.useDsScrollLock = __ds_scope.useDsScrollLock;
__ds_ns.BarChart = __ds_scope.BarChart;
__ds_ns.DataTable = __ds_scope.DataTable;
__ds_ns.LineChart = __ds_scope.LineChart;
__ds_ns.ProgressBar = __ds_scope.ProgressBar;
__ds_ns.ProgressRing = __ds_scope.ProgressRing;
__ds_ns.StatCard = __ds_scope.StatCard;
__ds_ns.AttendanceCalendar = __ds_scope.AttendanceCalendar;
__ds_ns.ChatBubble = __ds_scope.ChatBubble;
__ds_ns.GymProfileCard = __ds_scope.GymProfileCard;
__ds_ns.ImagePlaceholder = __ds_scope.ImagePlaceholder;
__ds_ns.MacroRow = __ds_scope.MacroRow;
__ds_ns.MemberCard = __ds_scope.MemberCard;
__ds_ns.MembershipCard = __ds_scope.MembershipCard;
__ds_ns.PaymentCard = __ds_scope.PaymentCard;
__ds_ns.QRCard = __ds_scope.QRCard;
__ds_ns.QRCode = __ds_scope.QRCode;
__ds_ns.ScanResult = __ds_scope.ScanResult;
__ds_ns.StreakCard = __ds_scope.StreakCard;
__ds_ns.Alert = __ds_scope.Alert;
__ds_ns.BottomSheet = __ds_scope.BottomSheet;
__ds_ns.ConfirmDialog = __ds_scope.ConfirmDialog;
__ds_ns.Drawer = __ds_scope.Drawer;
__ds_ns.EmptyState = __ds_scope.EmptyState;
__ds_ns.Modal = __ds_scope.Modal;
__ds_ns.Skeleton = __ds_scope.Skeleton;
__ds_ns.Spinner = __ds_scope.Spinner;
__ds_ns.Toast = __ds_scope.Toast;
__ds_ns.DatePicker = __ds_scope.DatePicker;
__ds_ns.Field = __ds_scope.Field;
__ds_ns.FileUpload = __ds_scope.FileUpload;
__ds_ns.FilterChip = __ds_scope.FilterChip;
__ds_ns.Input = __ds_scope.Input;
__ds_ns.OTPInput = __ds_scope.OTPInput;
__ds_ns.PhoneInput = __ds_scope.PhoneInput;
__ds_ns.ResendTimer = __ds_scope.ResendTimer;
__ds_ns.SearchInput = __ds_scope.SearchInput;
__ds_ns.Select = __ds_scope.Select;
__ds_ns.Textarea = __ds_scope.Textarea;
__ds_ns.BranchSwitcher = __ds_scope.BranchSwitcher;
__ds_ns.ListRow = __ds_scope.ListRow;
__ds_ns.Menu = __ds_scope.Menu;
__ds_ns.NavBar = __ds_scope.NavBar;
__ds_ns.Sidebar = __ds_scope.Sidebar;
__ds_ns.SiteHeader = __ds_scope.SiteHeader;
__ds_ns.TabBar = __ds_scope.TabBar;
__ds_ns.TopBar = __ds_scope.TopBar;
__ds_ns.inr = __ds_scope.inr;
})();
