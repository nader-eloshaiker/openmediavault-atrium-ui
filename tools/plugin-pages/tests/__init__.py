# SPDX-License-Identifier: GPL-3.0-or-later
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TREE = os.path.join(HERE, "fixtures", "tree")
sys.path.insert(0, os.path.dirname(HERE))
