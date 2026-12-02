//! Zip and Unzip commands
use crate::pre::*;

// The zip binaries are downloaded from GnuWin32
// The unzip binaries are compiled using Visual Studio 2022 (MSVC 19.36)
// with statically linked CRT, on my machine.

register_binaries!("zip", "unzip");

version_cache!(static CFG_VERSION = metadata::coreutils::zip::CFG_VERSION);

pub fn verify(_: &Context) -> cu::Result<Verified> {
    check_in_shaft!("zip");
    check_in_shaft!("unzip");
    check_version_cache!(CFG_VERSION);
    Ok(Verified::UpToDate)
}

pub fn install(ctx: &Context) -> cu::Result<()> {
    ctx.move_install_to_old_if_exists()?;
    // copy zip for windows from registry
    hmgr::repo::ensure_checkout()?;

    let pkg_path = cu::path!(hmgr::paths::repo_registry_packages() / "zip");
    let zip_path = pkg_path.join("zip-win");
    let unzip_path = pkg_path.join("unzip-win");
    let install_path = ctx.install_dir();
    cu::check!(
        cu::fs::rec_copy_inefficiently(&zip_path, &install_path),
        "failed to copy zip binaries from repo"
    )?;
    cu::check!(
        cu::fs::rec_copy_inefficiently(&unzip_path, &install_path),
        "failed to copy unzip binaries from repo"
    )?;

    Ok(())
}

pub fn uninstall(_: &Context) -> cu::Result<()> {
    Ok(())
}

pub fn configure(ctx: &Context) -> cu::Result<()> {
    let install_path = ctx.install_dir();
    ctx.add_item(Item::shim_bin(
        bin_name!("zip"),
        ShimCommand::target(install_path.join("zip.exe").into_utf8()?),
    ))?;
    ctx.add_item(Item::link_bin(
        bin_name!("unzip"),
        ShimCommand::target(install_path.join("zip.exe").into_utf8()?),
    ))?;

    CFG_VERSION.update()?;

    Ok(())
}
