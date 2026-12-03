//! Zip and Unzip commands from PATH

use crate::pre::*;

register_binaries!("zip", "unzip");

pub fn verify(_: &Context) -> cu::Result<Verified> {
    check_in_path!("zip");
    check_in_path!("unzip");
    Ok(Verified::UpToDate)
}

pub fn install(ctx: &Context) -> cu::Result<()> {
    verify(ctx)?;
    Ok(())
}

pub fn uninstall(_: &Context) -> cu::Result<()> {
    Ok(())
}
