//! Ghidra decompiler
use corelib::{jdksi, pyse};

use crate::pre::*;

register_binaries!(
    "ghidra",
    "pyghidra",
    "ghidra-java",
    "ghidra-python",
    "ghidra-uvx",
    "vighidra"
);
binary_dependencies!(Uv, Viopen, Jabba);
version_cache!(static VERSION = metadata::ghidra::VERSION);
version_cache!(static CFG_VERSION = metadata::ghidra::CFG_VERSION);
version_cache!(static NSO_LOADER_VERSION = metadata::ghidra::switch_loader::VERSION);

pub fn verify(_: &Context) -> cu::Result<Verified> {
    check_in_shaft!("ghidra");
    check_in_shaft!("pyghidra");
    check_in_shaft!("ghidra-java");
    check_in_shaft!("ghidra-python");
    check_in_shaft!("ghidra-uvx");
    check_in_shaft!("vighidra");
    check_version_cache!(VERSION);
    check_version_cache!(CFG_VERSION);
    check_version_cache!(NSO_LOADER_VERSION);
    Ok(Verified::UpToDate)
}

pub fn download(ctx: &Context) -> cu::Result<()> {
    hmgr::download_file(
        "ghidra.zip",
        metadata::ghidra::URL,
        metadata::ghidra::SHA,
        ctx.bar(),
    )?;
    hmgr::download_file(
        "switch-loader.zip",
        metadata::ghidra::switch_loader::URL,
        metadata::ghidra::switch_loader::SHA,
        ctx.bar(),
    )?;
    Ok(())
}
pub fn install(ctx: &Context) -> cu::Result<()> {
    if opfs::is_arm() {
        cu::bail!("Ghidra does not support Windows ARM");
    }
    let install_root = ctx.install_dir();
    let ghidra_install_dir = install_root.join("ghidra");

    if ghidra_install_dir.exists() {
        let old = install_root.join("ghidra-old");
        cu::fs::rec_remove(&old)?;
        cu::fs::rename(&ghidra_install_dir, old)?;
    }

    {
        let zip = hmgr::paths::download("ghidra.zip", metadata::ghidra::URL);
        let dist_name = format!("ghidra_{}_PUBLIC", metadata::ghidra::VERSION);
        opfs::unarchive_rename(
            &zip,
            &install_root,
            install_root.join(dist_name),
            &ghidra_install_dir,
            false,
            ctx.bar(),
        )?;
    }

    let extensions = install_root.join("extensions");
    cu::fs::make_dir(&extensions)?;

    {
        let zip = hmgr::paths::download("switch-loader.zip", metadata::ghidra::switch_loader::URL);
        cu::fs::rec_remove(extensions.join("SwitchLoader"))?;
        opfs::unarchive(&zip, &extensions, false)?;
        NSO_LOADER_VERSION.update()?;
    }

    VERSION.update()?;

    Ok(())
}
pub fn uninstall(ctx: &Context) -> cu::Result<()> {
    ctx.move_install_to_old_if_exists()?;
    Ok(())
}
pub fn configure(ctx: &Context) -> cu::Result<()> {
    let config = ctx.load_config(CONFIG)?;
    let install_root = ctx.install_dir();
    let ghidra_install_dir = install_root.join("ghidra");
    ctx.add_item(Item::user_env_var(
        "GHIDRA_INSTALL_DIR",
        ghidra_install_dir.as_utf8()?,
    ))?;

    let extensions = install_root.join("extensions");
    for e in cu::fs::read_dir(extensions)? {
        let e = e?;
        let name = e.file_name().into_utf8()?;
        apply_extension(ctx, &name)?;
    }

    let ghidra_java_dir = install_root.join("java");
    let jdk_install = jdksi::JdkStandaloneInstallation::new(&ghidra_java_dir, &config.jdk)?;
    cu::check!(
        jdk_install.ensure(ctx.bar()),
        "failed to install jdk for ghidra"
    )?;

    let python_dir = install_root.join("py");
    let pyghidra_wheel = {
        let pyghidra_wheel_dir =
            cu::path!(&ghidra_install_dir / "Ghidra" / "Features" / "PyGhidra" / "pypkg" / "dist");
        let mut found = None;
        for e in cu::fs::read_dir(&pyghidra_wheel_dir)? {
            let e = e?;
            let name = e.file_name();
            if name.as_encoded_bytes().starts_with(b"pyghidra-")
                && name.as_encoded_bytes().ends_with(b"py3-none-any.whl")
            {
                found = Some(name);
                break;
            }
        }
        let found = cu::check!(
            found,
            "cannot find wheel in pyghidra in {}",
            pyghidra_wheel_dir.display()
        )?;
        cu::print!("found pyghidra: {}", found.display());
        cu::path!(pyghidra_wheel_dir / found).into_utf8()?
    };
    let python_install = pyse::PythonStandaloneEnvironment::new(
        &python_dir, "3.14.10", vec!["pyghidra".to_string()],
        [("pyghidra".to_string(), pyghidra_wheel)].into_iter().collect(),
        "This is a shaft-managed Python standalone environment for Ghidra. Please use the pipi script to install dependencies".to_string()
    )?;
    cu::warn!(
        "PyGhidra's GUI mode requires setting DPI awareness manually on the python executable!"
    );
    cu::check!(
        python_install.ensure(ctx.bar()),
        "failed to install python for ghidra"
    )?;

    let python_bin = python_install.python_interpreter()?.into_utf8()?;
    let java_home = jdk_install.java_home();
    let java_path = java_home.join("bin");
    let add_java = |cmd: ShimCommand| {
        let cmd = cmd.envs([("JAVA_HOME".to_string(), java_home.as_utf8()?.to_string())]);
        let cmd = cmd.paths([java_path.as_utf8()?.to_string()]);
        cu::Ok(cmd)
    };

    ctx.add_item(Item::shim_bin(
        bin_name!("ghidra"),
        add_java(ShimCommand::target("cmd.exe").args([
            "/c".to_string(),
            format!(
                "\"{}\"",
                ghidra_install_dir.join("ghidraRun.bat").into_utf8()?
            ),
        ]))?,
    ))?;

    ctx.add_item(Item::shim_bin(
        bin_name!("pyghidra"),
        add_java(ShimCommand::target("uv").args([
            "run",
            "--no-project",
            "--python",
            &python_bin,
            "pyghidra",
        ]))?,
    ))?;
    ctx.add_item(Item::shim_bin(
        bin_name!("ghidra-python"),
        add_java(ShimCommand::target(&python_bin))?,
    ))?;
    ctx.add_item(Item::shim_bin(
        bin_name!("ghidra-uvx"),
        add_java(ShimCommand::target("uv").args(["run", "--no-project", "--python", &python_bin]))?,
    ))?;
    ctx.add_item(Item::shim_bin(
        bin_name!("ghidra-java"),
        add_java(ShimCommand::target(
            java_path.join(bin_name!("java")).into_utf8()?,
        ))?,
    ))?;
    ctx.add_item(Item::shim_bin(
        bin_name!("vighidra"),
        ShimCommand::target("viopen").args([install_root.into_utf8()?]),
    ))?;

    // zap launch properties as well
    {
        let java_home_override_line = format!("JAVA_HOME_OVERRIDE={}\n", java_home.as_utf8()?);
        let launch_properties_file =
            cu::path!(&ghidra_install_dir / "support" / "launch.properties");
        let launch_properties = cu::fs::read_string(&launch_properties_file)?;
        let mut out = String::new();
        let mut found = false;
        for line in launch_properties.lines() {
            if line.trim().starts_with("JAVA_HOME_OVERRIDE=") {
                found = true;
                out.push_str(&java_home_override_line);
                continue;
            }
            out.push_str(line);
            out.push('\n')
        }
        if !found {
            out.push_str(&java_home_override_line);
        }
        cu::fs::write(launch_properties_file, out)?;
        cu::print!("updated launch.properties");
    }

    CFG_VERSION.update()?;

    Ok(())
}

#[cu::context("failed to apply ghidra extension '{name}'")]
fn apply_extension(ctx: &Context, name: &str) -> cu::Result<()> {
    if matches!(name, "Ghidra" | "Eclipse" | "IDAPro") {
        cu::bail!("'{name}' conflicts with a built-in extension name");
    }
    let root = ctx.install_dir();
    let source_dir = cu::path!(&root / "extensions" / name);
    let target_dir = cu::path!(root / "ghidra" / "Extensions" / name);
    cu::fs::rec_remove(&target_dir)?;
    cu::fs::rec_copy_inefficiently(&source_dir, &target_dir)?;
    cu::print!("applied ghidra extension '{name}'");
    Ok(())
}

config_file! {
    static CONFIG: Config = {
        template: include_str!("config.toml"),
        migration: [],
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "kebab-case")]
struct Config {
    pub jdk: String,
}
