import type { MetafilePkg, MetaKeyValues } from "./metafile.mts"

import { fetch_from_github_release } from "./fetch/github_release.mts";
import { fetch_from_cratesio } from "./fetch/cratesio.mts";
import { fetch_from_apt } from "./fetch/apt.mts";
import { fetch_from_arch_linux, fetch_from_aur } from "./fetch/arch_linux.mts";
import { fetch_from_local_cargo_toml } from "./fetch/cargo_toml.mts";
import { fetch_latest_commit } from "./fetch/latest_commit.mts";
import { fetch_release_name } from "./fetch/release_description.mts";
import { strip, strip_v } from "./util.mts";
import { fetch_from_homebrew, fetch_from_homebrew_cask } from "./fetch/homebrew.mts";

const cfg_windows = (x: string) => `'cfg(windows)'.${x}`;
const cfg_linux = (x: string) => `'cfg(target_os="linux")'.${x}`;
const cfg_macos = (x: string) => `'cfg(target_os="macos")'.${x}`;
// const cfg_windows_arm64 = (x: string) => `'cfg(all(windows,target_arch="aarch64"))'.${x}`;
// const cfg_windows_x64 = (x: string) => `'cfg(all(windows,target_arch="x86_64"))'.${x}`;
// const cfg_arm64 = (x: string) => `'cfg(target_arch="aarch64")'.${x}`;
// const cfg_x64 = (x: string) => `'cfg(target_arch="x86_64")'.${x}`;

const match_cpu_arch = <T,>(key: string, obj: { arm: T, x64: T }) => {
    return {
        [`${key}.__match__`]: "opfs::cpu_arch()",
        [`${key}.'opfs::CpuArch::Arm64'`]: obj.arm,
        [`${key}.'opfs::CpuArch::X64'`]: obj.x64,
    } as const;
}
const match_linux_flavor = <T,>(key: string, obj: { pacman: T, apt: T }) => {
    return {
        [`${key}.__match__`]: "opfs::linux_flavor()",
        [`${key}.'opfs::LinuxFlavor::Pacman'`]: obj.pacman,
        [`${key}.'opfs::LinuxFlavor::Apt'`]: obj.apt,
    } as const;
}

const default_cratesio_fetcher = (crate: string): PackageFn => {
    return () => fetch_from_cratesio({crate});
};

export type PackageFn = (meta: MetafilePkg) => Promise<MetaKeyValues> | Promise<MetaKeyValues>[] | Promise<Promise<MetaKeyValues>[]>;
export const pkg__7z: PackageFn = (meta) => 
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: (tag) => {
            const version_no_dot = tag.replace(".","");
            return [
                `7z${version_no_dot}-arm64.exe`,
                `7z${version_no_dot}-x64.exe`,
                `7z${version_no_dot}-linux-x64.tar.xz`,
                `7z${version_no_dot}-mac.tar.xz`,
            ];
        },
        query: (_, tag, [win_arm, win_x64, linux, mac]) => ({
            VERSION: tag,
            ...match_cpu_arch(cfg_windows("SHA"), { arm: win_arm.sha, x64: win_x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
        })
    });
export const pkg_pwsh: PackageFn = (meta) =>
    fetch_from_github_release({
        repo: meta.repo(),
        tag: (tags) => {
            for (const tag of tags) { 
                if (!tag.includes("preview")) {
                    return tag;
                }
            }
            throw new Error("failed to find pwsh stable release");
        },
        artifacts: (tag) => {
            tag = strip_v(tag);
            return [`PowerShell-${tag}-win-arm64.zip`, `PowerShell-${tag}-win-x64.zip`];
        },
        query: (_, tag, [arm, x64]) => ({
            VERSION: strip_v(tag),
            ...match_cpu_arch("SHA", { arm: arm.sha, x64: x64.sha }),
        })
    });
export const pkg_cargo_binstall = default_cratesio_fetcher("cargo-binstall");
export const pkg_coreutils: PackageFn = (meta) => [
    fetch_from_cratesio({ crate: "eza", query: (v) => ({ "eza.VERSION": v }) }),
    fetch_from_arch_linux({ package: "zip", query: (version) => ({ "zip.VERSION": version }) }),
    fetch_from_arch_linux({ package: "unzip", query: (version) => ({ "unzip.VERSION": version }) }),
    fetch_from_arch_linux({ package: "tar", query: (version) => ({ "tar.VERSION": version }) }),
    fetch_from_arch_linux({ package: "which", query: (version) => ({ "which.VERSION": version }) }),
    fetch_from_arch_linux({ package: "bash", query: (version) => ({ "bash.VERSION": version }) }),
    fetch_from_arch_linux({ package: "bash-completion", query: (version) => ({ "bash_cmp.VERSION": version }) }),
    fetch_from_aur({ package: "yay-bin", query: (version) => ({ "yay.VERSION": version })}),
    fetch_from_cratesio({ crate: "sed", query: (v) => ({ "uutils_sed.VERSION": v }) }),
    fetch_from_github_release({
        repo: meta.repo("ms_coreutils"),
        tag: (tags) => {
            const expectedTag = "v" + meta.get("ms_coreutils.VERSION");
            if (tags.includes(expectedTag)) {
                return expectedTag;
            }
            throw new Error("failed to find expected tag " + expectedTag + " for ms_coreutils");
        },
        artifacts: (tag) => {
            tag = strip_v(tag);
            return [`coreutils-${tag}-arm64.zip`, `coreutils-${tag}-x64.zip`];
        },
        query: (_, _tag, [arm, x64]) => ({
            ...match_cpu_arch("ms_coreutils.SHA", { arm: arm.sha, x64: x64.sha }),
        })
    })
];
export const pkg_shellutils: PackageFn = async () => {
    return [
        fetch_from_local_cargo_toml({
            path: "../shutil-which/Cargo.toml",
            query: (v) => ({ "which.VERSION": v })
        }),
        fetch_from_local_cargo_toml({
            path: "../shutil-viopen/Cargo.toml",
            query: (v) => ({ "viopen.VERSION": v })
        }),
        fetch_from_local_cargo_toml({
            path: "../shutil-vipath/Cargo.toml",
            query: (v) => ({ "vipath.VERSION": v })
        }),
        fetch_from_local_cargo_toml({
            path: "../shutil-n/Cargo.toml",
            query: (v) => ({ "n.VERSION": v })
        }),
        fetch_from_local_cargo_toml({
            path: "../shutil-wsclip/Cargo.toml",
            query: (v) => ({ "wsclip.VERSION": v })
        }),
        fetch_from_local_cargo_toml({
            path: "../shutil-lfmt/Cargo.toml",
            query: (v) => ({ "lfmt.VERSION": v })
        }),
    ];
}
export const pkg_git: PackageFn = async () => [
    fetch_from_github_release({
        repo: "https://github.com/microsoft/git",
        artifacts: (tag) => {
            tag = strip_v(tag);
            return [`microsoft-git_${tag}_linux_amd64.deb`];
        },
        query: (_, tag, [linux]) => {
            tag = strip_v(tag);
            const i = tag.indexOf(".vfs");
            if (i===-1) { throw new Error("latest microsoft/git is not vfs"); }
            // lower 1 minor version for the requirement, since sometimes packagers like winget
            // lags behind
            let version = tag.substring(0, i);
            const i_dot = version.indexOf(".");
            if (i_dot===-1) { throw new Error("failed to parse git version"); }
            const i_dot2 = version.indexOf(".", i_dot+1);
            if (i_dot2===-1) { throw new Error("failed to parse git version"); }
            let minor_version = parseInt(version.substring(i_dot+1,i_dot2));
            if (minor_version !== 0) {
                if (!Number.isInteger(minor_version)) {throw new Error("failed to parse git version")}
                version = version.substring(0,i_dot+1) + (minor_version-1) + version.substring(i_dot2);
            }
            return {
                [cfg_windows("VERSION_REQ")]: version,
                [cfg_linux("MICROSOFT_VERSION_REQ")]: version,
                [cfg_linux("SHA")]: linux.sha,
                [cfg_linux("URL")]: linux.url,
            }
        }
    }),
    fetch_from_arch_linux({ package: "git", query: (version) => ({ [cfg_linux("PACMAN_VERSION")]: version }) }),
    fetch_from_cratesio({ crate: "git-delta", query: (version) => ({ "delta.VERSION": version }) }),
]
export const pkg_perl: PackageFn = () => fetch_from_arch_linux({ package: "perl", query: (v) => ({ [cfg_linux("VERSION")]: v }) });
export const pkg_curl: PackageFn = () => fetch_from_arch_linux({ package: "curl", query: (v) => ({ [cfg_linux("VERSION")]: v }) });
export const pkg_wget: PackageFn = (meta) => [
    fetch_from_arch_linux({ package: "wget", query: (version) => ({ [cfg_linux("VERSION")]: version }) }),
    fetch_from_homebrew({ package: "wget", query: (version) => ({ [cfg_macos("VERSION")]: version }) }),
    fetch_from_github_release({
        repo: meta.get(cfg_windows("REPO")),
        artifact: (all) => {
            const artifact = all.find(x => x.startsWith("wget-ucrt64-xp-openssl-lite"));
            if (!artifact) { throw new Error("could not find wget artifact for windows"); }
            return [ artifact ];
        },
        query: (_, tag, [art]) => {
            const vparts = tag.split('.');
            if (vparts.length < 3) { throw new Error("invalid wget tag format: "+tag); }
            const version = strip_v(vparts[0] + "." + vparts[1] + "." + vparts[2]);
            return {
                [cfg_windows("VERSION")]: version,
                [cfg_windows("URL")]: art.url,
                [cfg_windows("SHA")]: art.sha,
            };
        }
    })
];
export const pkg_fzf: PackageFn = (meta) =>
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: (tag) => {
            tag = strip_v(tag);
            return [
                `fzf-${tag}-windows_arm64.zip`,
                `fzf-${tag}-windows_amd64.zip`,
                `fzf-${tag}-darwin_arm64.tar.gz`,
                `fzf-${tag}-linux_amd64.tar.gz`,
            ];
        },
        query: (_, tag, [arm64, x64, mac, linux]) => ({
            VERSION: strip_v(tag),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm64.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
            ...match_cpu_arch(cfg_windows("URL"), { arm: arm64.url, x64: x64.url }),
            ...match_cpu_arch(cfg_linux("URL"), { arm: "<unsupported>", x64: linux.url }),
            ...match_cpu_arch(cfg_macos("URL"), { arm: mac.url, x64: "<unsupported>" }),
        })
    });
export const pkg_jq: PackageFn = (meta) =>
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: () => [
            "jq-windows-arm64.exe",
            "jq-windows-amd64.exe",
            "jq-linux-amd64",
            "jq-macos-arm64",
        ],
        query: (_, tag, [arm64, x64, linux, mac]) => {
            if (!tag.startsWith("jq-")) { throw new Error("invalid jq tag format: "+tag); }
            return {
                VERSION: tag.substring(3),
                ...match_cpu_arch(cfg_windows("SHA"), { arm: arm64.sha, x64: x64.sha }),
                ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
                ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
                ...match_cpu_arch(cfg_windows("URL"), { arm: arm64.url, x64: x64.url }),
                ...match_cpu_arch(cfg_linux("URL"), { arm: "<unsupported>", x64: linux.url }),
                ...match_cpu_arch(cfg_macos("URL"), { arm: mac.url, x64: "<unsupported>" }),
            };
        }
    });
export const pkg_task: PackageFn = (meta) =>
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: () => [
            "task_windows_arm64.zip", 
            "task_windows_amd64.zip", 
            "task_linux_amd64.tar.gz",
            "task_darwin_arm64.tar.gz"
        ],
        query: (_, tag, [arm64, x64, linux, mac]) => ({
            VERSION: strip_v(tag),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm64.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
        })
    });
export const pkg_bat = default_cratesio_fetcher("bat");
export const pkg_dust = default_cratesio_fetcher("du-dust");
export const pkg_fd = default_cratesio_fetcher("fd-find");
export const pkg_rg = default_cratesio_fetcher("ripgrep");
export const pkg_websocat = default_cratesio_fetcher("websocat");
export const pkg_zoxide = default_cratesio_fetcher("zoxide");
export const pkg_hack_font: PackageFn = (meta) => [
    fetch_from_arch_linux({
        package: "ttf-hack-nerd",
        query: (ver, rel) => ({ VERSION_PACMAN: `${ver}-${rel}` })
    }),
    fetch_from_homebrew_cask({
        cask: "font-hack-nerd-font",
        query: (ver) => ({ VERSION_HOMEBREW: ver })
    }),
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: () => ["Hack.zip"],
        query: (_, tag, [artifact]) => ({
            VERSION: strip_v(tag),
            SHA: artifact.sha,
        })
    })
];
export const pkg_terminal: PackageFn = (meta) =>
    fetch_from_github_release({
        repo: meta.get("clink.REPO"),
        artifact: (artifacts) => {
            for (const name of artifacts) {
                if (!name.startsWith("clink.")) continue;
                if (!name.endsWith(".zip")) continue;
                if (name.endsWith("symbols.zip")) continue;
                return [name];
            }
            throw new Error("failed to find clink artifact");
        },
        query: (_, tag, [zip]) => ({
            "clink.VERSION": strip_v(tag),
            "clink.SHA": zip.sha,
            "clink.URL": zip.url,
        })
    });
export const pkg_pnpm: PackageFn = (meta) =>
    fetch_from_github_release({
        repo: meta.repo(),
        tag: (tags) => {
            for (const t of tags) {
                if (t.startsWith("v12") && !t.includes("rc") && !t.includes("beta") && !t.includes("alpha")) {
                    return t;
                }
            }
            throw new Error("failed to find pnpm version (for 12 stable)");
        },
        artifact: () => [
            "pnpm-linux-x64.tar.gz",
            "pnpm-win32-x64.zip",
            "pnpm-win32-arm64.zip",
            "pnpm-darwin-arm64.tar.gz",
        ],
        query: (_, tag, [linux, x64, arm, mac]) => ({
            "VERSION": strip_v(tag),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
        })
    });
export const pkg_bun: PackageFn = (meta) => 
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: () => [
            "bun-linux-x64.zip",
            "bun-darwin-x64.zip",
            "bun-windows-x64.zip",
            "bun-windows-aarch64.zip",
        ],
        query: (_, tag, [linux,mac,x64,arm]) => ({
            "VERSION": strip(tag, "bun-v"),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
        })
    });

export const pkg_gh: PackageFn = (meta) =>
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: (tag) => {
            const version = strip_v(tag);
            return [
                `gh_${version}_windows_arm64.zip`,
                `gh_${version}_windows_amd64.zip`,
                `gh_${version}_linux_amd64.tar.gz`,
                `gh_${version}_macOS_arm64.zip`,
            ];
        },
        query: (_, tag, [arm64, x64, linux, mac]) => ({
            "VERSION": strip_v(tag),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm64.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
        })
    });
export const pkg_uv = default_cratesio_fetcher("uv");
export const pkg_gnucc: PackageFn = () => [
    fetch_from_arch_linux({ package: "gcc", query: (v) => ({ "gcc.VERSION": v.split("+", 2)[0] })}),
    fetch_from_arch_linux({ package: "binutils", query: (v) => ({ "binutils.VERSION": v.split("+", 2)[0] })}),
    fetch_from_arch_linux({ package: "gdb", query: (v) => ({ "gdb.VERSION": v }) })
];
export const pkg_build_essential_apt: PackageFn = () =>
    fetch_from_apt({ package: "build-essential", query: (v) => ({ "VERSION": v }) });
export const pkg_llvm_apt: PackageFn = () => [
    fetch_from_apt({ package: "clang", query: (v) => ({ "clang.VERSION": v }) }),
    fetch_from_apt({ package: "llvm", query: (v) => ({ "llvm.VERSION": v }) }),
    fetch_from_apt({ package: "lldb", query: (v) => ({ "lldb.VERSION": v }) }),
    fetch_from_apt({ package: "clangd", query: (v) => ({ "clangd.VERSION": v }) }),
    fetch_from_apt({ package: "clang-format", query: (v) => ({ "clang_format.VERSION": v }) }),
    fetch_from_apt({ package: "clang-tidy", query: (v) => ({ "clang_tidy.VERSION": v }) }),
];
export const pkg_clang: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: (tag) => {
            if (!tag.startsWith("llvmorg-")) { throw new Error("invalid llvm release tag: "+tag); }
            tag = tag.substring(8);
            return [ `clang+llvm-${tag}-aarch64-pc-windows-msvc.tar.xz`, `clang+llvm-${tag}-x86_64-pc-windows-msvc.tar.xz`];
        },
        query: (_, tag, [arm, x64]) => {
            return {
                [cfg_windows("LLVM_VERSION")]: tag.substring(8),
                ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
            };
        }
    }),
    fetch_from_arch_linux({ package: "clang", query: (v) => ({ [cfg_linux("LLVM_VERSION")]: v }) })
];
export const pkg_llvm_mingw: PackageFn = (meta) =>
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: (tag) => [
            `llvm-mingw-${tag}-ucrt-aarch64.zip`,
            `llvm-mingw-${tag}-ucrt-x86_64.zip`,
        ],
        query: async (repo, tag, [arm, x64]) => {
            const body = (await fetch_release_name(repo, tag)).trim();
            const match = body.match(/LLVM (\d+\.\d+\.\d+)/);
            if (!match) { throw new Error(`failed to find LLVM version in release description`); }
            const version = match[1];
            console.log("-- -- llvm-mingw version is "+version);
            return {
                "TAG": tag,
                [cfg_windows("LLVM_VERSION")]: version,
                ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
            };
        }
    });
export const pkg_cmake: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        tag: (tags) => {
            for (const t of tags) {
                if (!t.includes("rc")) {
                    return t;
                }
            }
            throw new Error("cannot find a non-rc version of cmake");
        },
        artifacts: (tag) => {
            tag = strip_v(tag);
            return [
                `cmake-${tag}-windows-arm64.zip`,
                `cmake-${tag}-windows-x86_64.zip`,
                `cmake-${tag}-linux-x86_64.tar.gz`,
            ];
        },
        query: (_, tag, [arm, x64, linux]) => ({
            [cfg_windows("VERSION")]: strip_v(tag),
            [cfg_linux("VERSION")]: strip_v(tag),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_windows("URL"), { arm: arm.url, x64: x64.url }),
            ...match_cpu_arch(cfg_linux("URL"), { arm: "<unsupported>", x64: linux.url }),
        })
    }),
    fetch_from_homebrew({ package: "cmake", query: (v) => ({ [cfg_macos("VERSION")]: v }) })
];
export const pkg_ninja: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: () => ["ninja-winarm64.zip", "ninja-win.zip", "ninja-linux.zip", "ninja-mac.zip"],
        query: (_, tag, [arm, x64, linux, mac]) => ({
            VERSION: strip_v(tag),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
            ...match_cpu_arch(cfg_windows("URL"), { arm: arm.url, x64: x64.url }),
            ...match_cpu_arch(cfg_linux("URL"), { arm: "<unsupported>", x64: linux.url }),
            ...match_cpu_arch(cfg_macos("URL"), { arm: mac.url, x64: "<unsupported>"}),
        })
    }),
]
export const pkg_starship = default_cratesio_fetcher("starship");
export const pkg_nvim: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: () => [
            "nvim-linux-x86_64.tar.gz",
            "nvim-win-arm64.zip",
            "nvim-win64.zip",
            "nvim-macos-arm64.tar.gz"
        ],
        query: (_, tag, [linux, arm, x64, mac]) => ({
            "VERSION": strip_v(tag),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
        })
    }),
];
export const pkg_tree_sitter: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: () => [
            "tree-sitter-linux-x64.gz",
            "tree-sitter-windows-arm64.gz",
            "tree-sitter-windows-x64.gz",
            "tree-sitter-macos-arm64.gz",
        ],
        query: (_, tag, [linux, arm, x64, mac]) => ({
            "VERSION": strip_v(tag),
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
            ...match_cpu_arch(cfg_linux("SHA"), { arm: "<unsupported>", x64: linux.sha }),
            ...match_cpu_arch(cfg_macos("SHA"), { arm: mac.sha, x64: "<unsupported>" }),
        })
    }),
];
export const pkg_hyprland: PackageFn = () => [
    fetch_from_arch_linux({ package: "kitty", query: (v) => ({ "kitty.VERSION": v })}),
    // fetch_from_arch_linux({ package: "hyprland", query: (v) => ({ "VERSION": v })}),
    // fetch_from_aur({ package: "hyprshutdown", query: (version) => ({ "hyprshutdown.VERSION": version })}),
]
export const pkg_framework16: PackageFn = async (meta) => {
    const kbd_repo = meta.repo("kbd_uleds");
    const kbd_commit = await fetch_latest_commit(kbd_repo);
    return [
        Promise.resolve({ "kbd_uleds.COMMIT": kbd_commit })
    ];
}
export const pkg_vcpkg: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        artifacts: () => [
            "vcpkg.exe",
            "vcpkg-arm64.exe"
        ],
        query: (_, tag, [x64, arm]) => ({
            "VERSION": tag,
            ...match_cpu_arch(cfg_windows("SHA"), { arm: arm.sha, x64: x64.sha }),
        })
    }),
    fetch_from_github_release({
        repo: meta.repo("source"),
        query: (_, tag) => ({ "source.TAG": tag })
    }),
];
export const pkg_java: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        minReleaseAgeDays: 0,
        query: (_, tag) => ({ "VERSION": strip_v(tag) }),
    })
];
export const pkg_gradle: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        minReleaseAgeDays: 0,
        query: (_, tag) => ({ "VERSION": strip_v(tag) }),
    })
];
export const pkg_hexrays: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo("catppuccin"),
        minReleaseAgeDays: 0,
        artifacts: (tag) => [ `catppuccin-ida-${tag}.zip` ],
        query: (_, tag, [zip]) => ({
            "catppuccin.VERSION": strip_v(tag),
            "catppuccin.URL": zip.url,
            "catppuccin.SHA": zip.sha,
        }),
    }),
    fetch_from_github_release({
        repo: meta.repo("mcp"),
        artifacts: (tag) => [ `ida-mcp-plugin-${strip_v(tag)}.zip` ],
        query: (_, tag, [zip]) => ({
            "mcp.VERSION": strip_v(tag),
            "mcp.URL": zip.url,
            "mcp.SHA": zip.sha,
        }),
    }),
];
export const pkg_ghidra: PackageFn = (meta) => [
    fetch_from_github_release({
        repo: meta.repo(),
        artifact: (all) => {
            const artifact = all.find(x => x.startsWith("ghidra_") && x.endsWith(".zip"));
            if (!artifact) { throw new Error("could not find ghidra artifact"); }
            return [ artifact ];
        },
        query: (_, tag, [zip]) => {
            if (!tag.startsWith("Ghidra_") || !tag.endsWith("_build")) {
                throw new Error(`invalid ghidra tag format: ${tag}`)
            }
            const version = tag.substring(7, tag.length-6);
            return {
                "VERSION": version,
                "URL": zip.url,
                "SHA": zip.sha,
            }
        },
    }),
    fetch_from_github_release({
        repo: meta.repo("switch_loader"),
        artifact: (all) => {
            const artifact = all.find(x => x.startsWith("SwitchLoader-") && x.endsWith(".zip"));
            if (!artifact) { throw new Error("could not find switch loader artifact"); }
            return [ artifact ];
        },
        query: (_, tag, [zip]) => {
            const version = strip_v(tag.split("-")[0]);
            return {
                "switch_loader.VERSION": version,
                "switch_loader.URL": zip.url,
                "switch_loader.SHA": zip.sha,
            }
        },
    }),
];
