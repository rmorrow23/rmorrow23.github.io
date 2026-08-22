import tkinter as tk
from tkinter import ttk, messagebox
import networkx as nx
import matplotlib.pyplot as plt
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
import random
from PIL import Image, ImageTk, ImageDraw
import os
import math

class ResourceGameApp:
    def __init__(self, root):
        self.root = root
        #sets the title of the window
        self.root.title("Resource Collection Game")

        # Setup dark theme
        self.root.tk.call("source", "azure-dark.tcl")  #load dark theme
        style = ttk.Style()
        style.theme_use("azure-dark")
        style.configure("TFrame", background = "#272727")
        style.configure("TLabel", background="#272727", foreground = "white", font = ("Arial", 13))
        style.configure("TButton", background="#3e3e3e", foreground = "white", borderwidth = 0, font = ("Arial", 13), padding = 10)
        style.map("TButton", background = [('active', '#545454')])
        self.style = style
        self.style.configure("Toggle.TButton", padding=10, width=12, anchor="center", font = ("Arial", 13))
        self.style.map("Toggle.TButton",
            foreground=[('selected', "white"), ("!selected", "#b3b3b3")],
            background=[('selected', '#545454'), ("!selected", "#3e3e3e")])

        #intitalizes all of the needed variables to their respected starting values
        self.graph = self.create_game_graph()
        self.player_position = "Town"
        self.selected_nodes = []  # Store selected nodes for pathfinding
        self.node_positions = self.calculate_node_positions()
        self.collected_resources = 0
        self.target_resources = 3
        self.resource_locations = self.generate_resource_locations()
        self.move_count = 0
        self.past_scores = []
        self.dijkstra_path = [] #store the generated dijkstra path
        self.game_mode = tk.BooleanVar(value=True)  # True for "Move", False for "Path"

        # Load Images
        self.player_icon_image = Image.open("player_icon.png").resize((30,30))
        self.player_icon = ImageTk.PhotoImage(self.player_icon_image)
        self.resource_icon_image = Image.open("resource_icon.png").resize((15,15))
        self.resource_icon = ImageTk.PhotoImage(self.resource_icon_image)
        self.background_image = Image.open("background.png").resize((1, 1))
        self.background_photo = ImageTk.PhotoImage(self.background_image)

        #calls all the functions to setup the game and the graph
        self.setup_ui()
        self.update_player_display()
        self.visualize_graph()
        self.draw_board()
        self.highlight_valid_moves()


    def create_game_graph(self):
            """Creates the game graph."""
            graph = nx.Graph()
            #creates the list of nodes to add to the graph
            nodes = [
                "Town", "Forest", "River", "Mine", "Cave", "Mountains",
                "Lake", "Ruins", "Hill", "Canyon", "Plains", "Swamp",
                "Cliffs", "Valley", "Pass", "Oasis", "Desert", "Coast",
                "Volcano", "Peak", "Ridge", "Marsh"
            ]
            #adds the nodes to the graph
            graph.add_nodes_from(nodes)
            #creates the list of edges to add to the graph
            edges = [
                ("Town", "Forest"), ("Town", "River"), ("Forest", "Mine"), ("Forest", "Cave"),
                ("River", "Mountains"), ("River", "Lake"), ("Mine", "Ruins"), ("Cave", "Hill"),
                ("Mountains", "Canyon"), ("Lake", "Plains"), ("Ruins", "Swamp"), ("Hill", "Cliffs"),
                ("Canyon", "Valley"), ("Plains", "Pass"), ("Swamp", "Oasis"), ("Cliffs", "Desert"),
                ("Valley", "Coast"), ("Pass", "Volcano"), ("Oasis", "Peak"), ("Desert", "Ridge"),
                ("Coast", "Marsh"), ("Volcano", "Ridge"), ("Peak", "Marsh"), ("Town", "Marsh"),
                ("Coast", "Peak")

            ]
            #adds the edges(connections) to the graph
            graph.add_edges_from(edges)
            return graph

    def generate_resource_locations(self):
      """Assigns random resource locations"""
      resource_locations = random.sample(list(self.graph.nodes), 3)
      return resource_locations

    def calculate_node_positions(self):
            """Calculates positions for the nodes on the canvas."""
            positions = {}
            num_nodes = len(self.graph.nodes())
            rows = int(num_nodes**0.5) + 1
            cols = num_nodes // rows + 1
            padding_x = 100 #hardcoded
            padding_y = 90 #hardcoded
            for i, node in enumerate(self.graph.nodes()):
                row = i // cols
                col = i % cols
                x = (col+1) * padding_x
                y = (row+1) * padding_y
                positions[node] = (x,y)
            return positions

    def setup_ui(self):
        """Sets up the main UI elements."""
        # Game board frame with canvas
        game_frame = ttk.Frame(self.root, padding=2, style = "TFrame")
        game_frame.grid(row=0, column=0, sticky=(tk.W, tk.E, tk.N, tk.S), padx = 20, pady = 20)

        self.game_canvas = tk.Canvas(game_frame, width=800, height=450, bg="#4f4f4f") #hardcoded
        self.game_canvas.pack(fill="both", expand=True)

        # Set background image
        self.canvas_background = self.game_canvas.create_image(0, 0, image=self.background_photo, anchor='nw')
        self.game_canvas.lower(self.canvas_background)
        self.game_canvas.bind("<Button-1>", self.canvas_click) #bind canvas to click

        # Player info label
        self.player_label = ttk.Label(game_frame, text="Player Position: Town\n Resources: 0 \nMoves: 0", padding=10, style = "TLabel" , justify = tk.LEFT)
        self.player_label.pack(pady = 10)

        # Graph display frame
        graph_frame = ttk.Frame(self.root, padding="10", style = "TFrame")
        graph_frame.grid(row=0, column=1, sticky=(tk.W, tk.E, tk.N, tk.S), padx = 20, pady = 20)
        self.graph_display = graph_frame
        self.canvas = None  # Placeholder for the matplotlib canvas

        # Algorithm results frame
        algo_frame = ttk.Frame(self.root, padding="10", style = "TFrame")
        algo_frame.grid(row=1, column=1, sticky=(tk.W, tk.E, tk.N, tk.S), padx = 20, pady = 20)
        self.algo_display = algo_frame
        
        #setup the BFS label
        self.bfs_label = ttk.Label(algo_frame, text = "BFS Traversal:",  wraplength = 300, justify = tk.LEFT, style = "TLabel")
        self.bfs_label.grid(row = 0, column = 0, sticky= tk.W)
        self.bfs_result_label = ttk.Label(algo_frame, text = "", wraplength = 300, justify = tk.LEFT, style = "TLabel")
        self.bfs_result_label.grid(row = 0, column = 1, sticky= tk.E)
        
        #setup the dijkstra label
        self.dijkstra_label = ttk.Label(algo_frame, text = "Dijkstra Path:", wraplength = 300, justify = tk.LEFT, style = "TLabel")
        self.dijkstra_label.grid(row = 1, column = 0, sticky = tk.W)
        self.dijkstra_result_label = ttk.Label(algo_frame, text = "", wraplength = 300, justify = tk.LEFT, style = "TLabel")
        self.dijkstra_result_label.grid(row = 1, column = 1, sticky= tk.E)
        
        #setup the A* label
        self.astar_label = ttk.Label(algo_frame, text = "A* Path:", wraplength = 300, justify = tk.LEFT, style = "TLabel")
        self.astar_label.grid(row = 2, column = 0, sticky= tk.W)
        self.astar_result_label = ttk.Label(algo_frame, text = "", wraplength = 300, justify = tk.LEFT, style = "TLabel")
        self.astar_result_label.grid(row = 2, column = 1, sticky = tk.E)


        # Button/Instruction frame
        button_frame = ttk.Frame(self.root, padding=10, style = "TFrame")
        button_frame.grid(row = 1, column = 0, sticky=(tk.W, tk.E, tk.N, tk.S), padx = 20, pady = 20)

        # Instructions Label in button frame
        instructions = "Click a location on the board to move to it.\n" \
                         "Collect 3 resources to win!\n" \
                         "Use the switch to choose to see a path, or move the player."
        self.instructions_label = ttk.Label(button_frame, text = instructions, wraplength = 300, justify = tk.LEFT, style = "TLabel")
        self.instructions_label.grid(row = 0, column = 0, columnspan = 3, pady = 10)

        # restart button in the button frame
        self.restart_button = ttk.Button(button_frame, text = "Restart", command = self.restart_game, style = "TButton")
        self.restart_button.grid(row = 1, column = 0, pady=10, padx = 5, sticky=tk.EW) #add padx here

        # reset Path button in button frame
        self.reset_path_button = ttk.Button(button_frame, text="Reset Path", command=self.reset_path, style = "TButton")
        self.reset_path_button.grid(row = 1, column = 1, pady=10, padx = 5, sticky=tk.EW) #add padx here

         # Create the path/move toggle switch in button frame
        self.game_mode_switch = ttk.Button(button_frame, text="Move Mode", command=self.toggle_game_mode, style = "Toggle.TButton")
        self.game_mode_switch.grid(row = 1, column = 2, pady=10, padx = 5, sticky = tk.EW) #add padx here

    def draw_board(self):
            """Draws the game board on the canvas."""
            self.game_canvas.delete("all")  # Clear the canvas
             # Set background image (keep it at bottom)
            self.canvas_background = self.game_canvas.create_image(0, 0, image=self.background_photo, anchor='nw')
            self.game_canvas.lower(self.canvas_background)

            # Draw edges
            for edge in self.graph.edges():
                pos1 = self.node_positions[edge[0]]
                pos2 = self.node_positions[edge[1]]
                self.game_canvas.create_line(pos1, pos2, fill='gray', width=3)
                
             # Draw highlighted path
            if len(self.dijkstra_path) > 1:
                for i in range(len(self.dijkstra_path) - 1):
                  pos1 = self.node_positions[self.dijkstra_path[i]]
                  pos2 = self.node_positions[self.dijkstra_path[i+1]]
                  self.game_canvas.create_line(pos1, pos2, fill="yellow", width = 5)

            # Draw nodes with icons
            for node, (x, y) in self.node_positions.items():
              if node in self.resource_locations: #render the resources as a gold circle within the node
                    self.game_canvas.create_image(x, y, image = self.resource_icon)
              if node == self.player_position:
                    self.game_canvas.create_image(x, y, image = self.player_icon)
              self.game_canvas.create_text(x, y+15, text = node, font = ("Arial", 12, "bold"), fill = "white")

    def highlight_valid_moves(self):
        """Highlights all valid move from the player position"""
        if self.game_mode.get():
            if len(self.selected_nodes) < 2 :
                for neighbor in self.graph.neighbors(self.player_position):
                    x, y = self.node_positions[neighbor]
                    self.game_canvas.create_oval(x - 10 , y - 10, x + 10, y + 10, width = 2, outline="lightblue")

    def canvas_click(self, event):
        """Handles click events for moving on the canvas or selecting path."""
        clicked_node = None
        for node, (x,y) in self.node_positions.items():
            x1, y1 = x - 20, y - 20
            x2, y2 = x + 20, y + 20
            if x1 <= event.x <= x2 and y1 <= event.y <= y2:
                clicked_node = node
                break

        if clicked_node:
            if self.game_mode.get():  # "Move" mode
                self.node_clicked(clicked_node)
            else: #Path mode
                if len(self.selected_nodes) < 2: #Select starting and ending node
                    self.selected_nodes.append(clicked_node)
                    self.draw_board()
                if len(self.selected_nodes) == 2: #If 2 nodes are selected, find path
                    start_node, end_node = self.selected_nodes[0], self.selected_nodes[1]
                    try:
                        self.dijkstra_path = nx.dijkstra_path(self.graph, start_node, end_node)
                        self.dijkstra_result_label.config(text = f"{self.dijkstra_path}", wraplength = 300 )
                        astar_path = nx.astar_path(self.graph, start_node, end_node, heuristic=self.heuristic)
                        self.astar_result_label.config(text = f"{astar_path}", wraplength = 300)
                    except nx.NetworkXNoPath:
                        self.dijkstra_result_label.config(text=f"No Path Found", wraplength = 300)
                        self.astar_result_label.config(text = f"No Path Found", wraplength = 300)
                    self.draw_board()
                    self.visualize_graph() # highlight the path in the graph

    def node_clicked(self, node):
        """Handles node click events for movement."""
        if node in self.graph.neighbors(self.player_position):
            self.player_position = node
            self.collect_resource()
            self.move_count += 1
            self.update_player_display()
            self.draw_board()
            self.visualize_graph()
            self.highlight_valid_moves()
            self.check_win_condition()
            self.perform_algorithms()
        else:
            messagebox.showinfo("Invalid Move", "That is not a valid move.")

    def collect_resource(self):
        """Checks if the player has moved to a resource and collects them."""
        if self.player_position in self.resource_locations:
            self.collected_resources += 1
            self.resource_locations.remove(self.player_position)

    def update_player_display(self):
        """Updates player position and resource count display."""
        self.player_label.config(text=f"Player Position: {self.player_position} \nResources: {self.collected_resources} \nMoves: {self.move_count}", wraplength = 300)

    def check_win_condition(self):
        """Checks if the player has won and displays a win message."""
        if self.collected_resources >= self.target_resources:
             self.past_scores.append(self.move_count)
             messagebox.showinfo("Game Over", f"You win! You have collected all the resources in {self.move_count} moves!\n\n Previous Scores: {self.past_scores}")

    def restart_game(self):
       """Restarts the game."""
       self.player_position = "Town"
       self.selected_nodes = []
       self.collected_resources = 0
       self.resource_locations = self.generate_resource_locations()
       self.move_count = 0
       self.dijkstra_path = [] #clear dijkstra
       self.update_player_display()
       self.draw_board()
       self.visualize_graph()
       self.highlight_valid_moves()
       self.perform_algorithms()

    def reset_path(self):
        """Resets the selected path."""
        self.selected_nodes = []
        self.dijkstra_path = [] #clear dijkstra path
        self.draw_board()
        self.visualize_graph()
        self.perform_algorithms()

    def toggle_game_mode(self):
        """Toggles between move and path mode."""
        self.game_mode.set(not self.game_mode.get())
        if self.game_mode.get():
           self.game_mode_switch.config(text = "Move Mode")
        else:
          self.game_mode_switch.config(text="Path Mode")
        self.selected_nodes = []
        self.dijkstra_path = []
        self.draw_board()
        self.visualize_graph()
        self.highlight_valid_moves()

    def perform_algorithms(self):
        """Perform traversal and pathfinding algorithms and update display."""
         # BFS traversal from starting point
        bfs_nodes = list(nx.bfs_tree(self.graph, "Town").nodes())
        self.bfs_result_label.config(text = f"{bfs_nodes}", wraplength = 300)
        resource_locations = self.resource_locations
        if resource_locations:
          try:
            dijkstra_path = nx.dijkstra_path(self.graph, "Town", resource_locations[0])
            self.dijkstra_result_label.config(text=f"{dijkstra_path}", wraplength = 300)
            astar_path = nx.astar_path(self.graph, "Town", resource_locations[0], heuristic=self.heuristic)
            self.astar_result_label.config(text = f"{astar_path}", wraplength = 300)
          except nx.NetworkXNoPath:
             self.dijkstra_result_label.config(text=f"No Path Found", wraplength = 300)
             self.astar_result_label.config(text = f"No Path Found", wraplength = 300)

        else:
            self.dijkstra_result_label.config(text=f"No Path Available", wraplength = 300)
            self.astar_result_label.config(text = f"No Path Available", wraplength = 300)

    def dijkstra_search(self, start_node, end_node):
      """Performs Dijkstra's algorithm to find the shortest path."""
      try:
         shortest_path = nx.dijkstra_path(self.graph, start_node, end_node)
         return shortest_path
      except nx.NetworkXNoPath:
        return []

    def heuristic(self, node1, node2):
        """A simple heuristic function using straight line distance"""
        node_positions = {
            "Town": (1,1), "Forest": (2,2), "River": (2,0), "Mine": (3,2), "Cave": (4,2), "Mountains": (2,-1),
            "Lake": (2,-2), "Ruins": (3,1), "Hill": (4,1), "Canyon": (4,-1), "Plains": (1,-3), "Swamp": (2,-1),
            "Cliffs": (4,0), "Valley": (4,-2), "Pass": (5,-2), "Oasis": (1,-4), "Desert": (2,-4), "Coast": (2, -3),
            "Volcano": (4,-4), "Peak": (5,-4), "Ridge": (0,-4), "Marsh":(1,0)
        }
        x1,y1 = node_positions[node1]
        x2,y2 = node_positions[node2]
        distance = math.sqrt(((x2 - x1)**2) + ((y2-y1)**2))
        return distance

    def visualize_graph(self):
        """Visualizes the graph using matplotlib and embeds it in Tkinter."""
        if self.canvas:
            self.canvas.get_tk_widget().destroy()  # Clear old graph

        fig, ax = plt.subplots(figsize=(5, 5)) #Hardcoded size
        pos = nx.spring_layout(self.graph, seed=42)

        # Draw edges
        nx.draw_networkx_edges(self.graph, pos, ax=ax, edge_color="gray") # all edges

         # Highlight edges that lead to the Dijkstra path
        valid_edges = []
        for i in range(len(self.dijkstra_path)-1):
             valid_edges.append((self.dijkstra_path[i], self.dijkstra_path[i+1]))
        nx.draw_networkx_edges(self.graph, pos, edgelist=valid_edges, ax=ax, edge_color="yellow", width=3)

        # Highlight edges that lead to valid moves
        valid_edges2 = []
        if self.game_mode.get():
            for neighbor in self.graph.neighbors(self.player_position):
              valid_edges2.append((self.player_position, neighbor))
        nx.draw_networkx_edges(self.graph, pos, edgelist = valid_edges2, ax = ax, edge_color="blue", width=3)

        # Draw nodes
        nx.draw_networkx_nodes(self.graph, pos, node_color='skyblue', ax=ax, node_size = 400) #Hardcoded node size

        # Highlight player position
        nx.draw_networkx_nodes(self.graph, pos, nodelist=[self.player_position], node_color='red', ax=ax, node_size = 800) #Hardcoded player size

        nx.draw_networkx_labels(self.graph, pos, ax=ax, font_size = 14) #Hardcoded text size

        canvas = FigureCanvasTkAgg(fig, master=self.graph_display)
        self.canvas = canvas
        canvas.draw()
        canvas.get_tk_widget().pack(side=tk.TOP, fill=tk.BOTH, expand=True)


def main():
    root = tk.Tk()
    root.geometry("1200x800") # Hardcoded window size
    root.grid_rowconfigure(0, weight=1)
    root.grid_columnconfigure(0, weight=1)
    root.grid_columnconfigure(1, weight=1)
    root.configure(bg="#4f4f4f")  # Set main window background to dark grey
    app = ResourceGameApp(root)
    app.perform_algorithms()
    root.mainloop()


if __name__ == "__main__":
   main()