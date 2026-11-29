"""Initialize an independent data volume once, then run the bundled site."""
import os
from pathlib import Path
import shutil

seed = Path('/portable-snapshot')
data = Path('/data')
data.mkdir(parents=True, exist_ok=True)
if not (data / 'mosphysics.sqlite').exists():
    for source in seed.iterdir():
        if source.name == 'mosphysics.sqlite':
            continue
        target = data / source.name
        if source.is_dir():
            shutil.copytree(source, target, dirs_exist_ok=True)
        else:
            shutil.copy2(source, target)
    # Publish the database last so a partial initialization can be retried.
    temporary = data / 'portable-initializing.sqlite'
    shutil.copy2(seed / 'mosphysics.sqlite', temporary)
    temporary.replace(data / 'mosphysics.sqlite')
os.execvp('uvicorn', ['uvicorn', 'backend.main:app', '--host', '0.0.0.0', '--port', '8000'])
