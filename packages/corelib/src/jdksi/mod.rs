use std::path::{Path, PathBuf};
use std::sync::Arc;

use cu::pre::*;

pub struct JdkStandaloneInstallation {
    /// The JDK version string, for example microsoft@25
    version: String,

    /// The installation directory
    ///
    /// JAVA_HOME will be this directory on non-macos and `<dir>/Contents/Home`
    /// on MacOS
    location: PathBuf,
}

impl JdkStandaloneInstallation {
    /// Create the Jdk standalone installation structure bound to the specific version and location
    pub fn new(location: impl AsRef<Path>, version: &str) -> cu::Result<Self> {
        let location = location.as_ref().normalize()?;
        cu::debug!(
            "created java standalone installation handle: version={version}, location: '{}'",
            location.display()
        );

        Ok(Self {
            version: version.trim().to_string(),
            location,
        })
    }

    /// Get the path suitable for JAVA_HOME
    pub fn java_home(&self) -> PathBuf {
        if cfg!(target_os = "macos") {
            cu::path!(&(&self.location) / "Contents" / "Home")
        } else {
            self.location.clone()
        }
    }

    /// Ensure the Jdk is set-up and the same version
    pub fn ensure(&self, bar: Option<Arc<cu::ProgressBar>>) -> cu::Result<()> {
        cu::check!(
            cu::which("jabba"),
            "jabba is required for setting up standalone jdk installations, please run `shaft sync java`"
        )?;
        match self.read_version() {
            Err(e) => {
                cu::debug!("{e:?}");
            }
            Ok(x) => {
                if x == self.version {
                    cu::print!("java installation is up-to-date: {x}");
                    return Ok(());
                }
                cu::hint!(
                    "updating java installation for ghidra: {} -> {}",
                    self.version,
                    x
                )
            }
        }

        self.install(bar)
    }

    fn install(&self, bar: Option<Arc<cu::ProgressBar>>) -> cu::Result<()> {
        let (child, bar, _) = cu::which("jabba")?
            .command()
            .add(cu::args![
                "install",
                &self.version,
                "--output",
                &self.location
            ])
            .stdoe(
                cu::pio::spinner(format!("installing standalone jdk {}", self.version))
                    .configure_spinner(|b| b.parent(bar)),
            )
            .stdin_null()
            .spawn()?;
        child.wait_nz()?;
        bar.done();
        let jdk_version_file = self.location.join("JDK_VERSION.txt");
        cu::fs::write(jdk_version_file, &self.version)?;
        Ok(())
    }

    #[cu::context("cannot read java installation version")]
    fn read_version(&self) -> cu::Result<String> {
        let jdk_version_file = self.location.join("JDK_VERSION.txt");
        if !jdk_version_file.exists() {
            cu::bail!("JDK_VERSION.txt does not exist");
        }
        let version = cu::fs::read_string(jdk_version_file)?;
        Ok(version.trim().to_string())
    }
}
