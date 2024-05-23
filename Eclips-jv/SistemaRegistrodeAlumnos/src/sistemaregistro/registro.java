//***SISTEMA PARA CONSULTAR Y ELIMINAR POR ID, ASÍ COMO REGISTRAR NUEVO ALUMNO**** 

package sistemaregistro;

import java.awt.EventQueue;
import java.awt.Font;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

import javax.swing.JButton;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.JTextField;
import javax.swing.SwingConstants;
import javax.swing.border.EmptyBorder;

public class registro extends JFrame {

	private static final long serialVersionUID = 1L;
	private JPanel contentPane;
	private JTextField txtRegistro;
	private JTextField textField;
	private JTextField textField_1;

	/**
	 * Launch the application.
	 */
	public static void main(String[] args) {
		EventQueue.invokeLater(new Runnable() {
			public void run() {
				try {
					registro frame = new registro();
					frame.setVisible(true);
				} catch (Exception e) {
					e.printStackTrace();
				}
			}
		});
	}

	/**
	 * Create the frame.
	 */
	//Crear conexion de manera global llamando a la clase conexion
	conexion db = new conexion();
	Connection cin = db.conectar();
	String idalumnos, alumnos;													//Definir variables de manera global para no declararlas en cada método
	PreparedStatement ps; 
	
	
	private JTextField textField_2;
	private JLabel lblNewLabel_2;
	private JButton btnNewButton_1;
	private JButton btnNewButton_2;
	
	
	public registro() {
		setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
		setBounds(100, 100, 450, 300);
		contentPane = new JPanel();
		contentPane.setBorder(new EmptyBorder(5, 5, 5, 5));

		setContentPane(contentPane);
		contentPane.setLayout(null);
		
		JPanel panel = new JPanel();
		panel.setBounds(0, 0, 434, 261);
		contentPane.add(panel);
		panel.setLayout(null);
		
		txtRegistro = new JTextField();
		txtRegistro.setHorizontalAlignment(SwingConstants.CENTER);
		txtRegistro.setFont(new Font("Arial Black", Font.PLAIN, 14));
		txtRegistro.setText("REGISTRO");
		txtRegistro.setBounds(141, 22, 104, 20);
		panel.add(txtRegistro);
		txtRegistro.setColumns(10);
		
		textField = new JTextField();
		textField.setBounds(298, 63, 86, 20);
		panel.add(textField);
		textField.setColumns(10);
		
		textField_1 = new JTextField();
		textField_1.setBounds(298, 106, 86, 20);
		panel.add(textField_1);
		textField_1.setColumns(10);
		
		JButton btnNewButton = new JButton("REGISTRAR");
		btnNewButton.addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				
				//DEclaraci´´on de variables
				String idalumnos;
				String alumnos;
				String matricula;
		
				
				idalumnos=textField.getText();
				alumnos = textField_1.getText();
				matricula = textField_2.getText();
				
				PreparedStatement ps;
				
				String insertar = "INSERT INTO `bdd`.`alumnos` (`idalumnos`, `alumnos`, `matricula`) VALUES (?,?,?)";	//Dirección para registrar nuevo alumno
				
				try {
					ps = cin.prepareCall(insertar);
					System.out.println("Registrando");
					ps.setString(1, idalumnos);
					ps.setString(2, alumnos);
					ps.setString(3, matricula);
					
					int registro1 = ps.executeUpdate();
					if(registro1>0) {
						JOptionPane.showMessageDialog(null, "Registro guardado", "bien", JOptionPane.QUESTION_MESSAGE,null);
						textField.setText("");
						textField_1.setText("");
						textField_2.setText("");
					}else {
						JOptionPane.showMessageDialog(null, "Error al guardar", "error", JOptionPane.ERROR_MESSAGE);
					}
				} catch (Exception e2) {
					// TODO: handle exception
					e2.printStackTrace();
				}
			}
		});
		btnNewButton.setBounds(51, 205, 104, 23);
		panel.add(btnNewButton);
		
		JLabel lblNewLabel = new JLabel("id alumno");
		lblNewLabel.setHorizontalAlignment(SwingConstants.CENTER);
		lblNewLabel.setBounds(51, 66, 139, 14);
		panel.add(lblNewLabel);
		
		JLabel lblNewLabel_1 = new JLabel("Nombre alumno");
		lblNewLabel_1.setHorizontalAlignment(SwingConstants.CENTER);
		lblNewLabel_1.setBounds(75, 109, 115, 17);
		panel.add(lblNewLabel_1);
		
		textField_2 = new JTextField();
		textField_2.setBounds(298, 148, 86, 20);
		panel.add(textField_2);
		textField_2.setColumns(10);
		
		lblNewLabel_2 = new JLabel("Matrícula");
		lblNewLabel_2.setBounds(90, 155, 68, 14);
		panel.add(lblNewLabel_2);
		
		btnNewButton_1 = new JButton("CONSULTAR");
		btnNewButton_1.addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				
				idalumnos = textField.getText();
				
				String consultar = "SELECT * FROM bdd.alumnos where idalumnos = ?";	//Buscar por idalumnos en la tabla de mysql 
			
				try {
					ps = cin.prepareCall(consultar);								//Buscar
					System.out.println("Registrando");
					ps.setString(1, idalumnos);
					
					ResultSet consulta = ps.executeQuery();							//Buscar coincidencia
					if(consulta.next()) {											//Si encuentra conicidencia
						textField.setText(consulta.getString("idalumnos"));			//Devolver id
						textField_1.setText(consulta.getString("alumnos"));			//Devolvernombre
						textField_2.setText(consulta.getString("matricula")); 		//Devolver matricula
						
						JOptionPane.showMessageDialog(null, "Encontrado", "bien", JOptionPane.QUESTION_MESSAGE,null);
					}else {
						JOptionPane.showMessageDialog(null, "No encontrado", "error", JOptionPane.ERROR_MESSAGE);
					}
				} catch (SQLException e1) {
					// TODO: handle exception
					e1.printStackTrace();
				}
			}
		});
		btnNewButton_1.setBounds(170, 205, 109, 23);
		panel.add(btnNewButton_1);
		
		btnNewButton_2 = new JButton("Eliminar");
		btnNewButton_2.addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				idalumnos = textField.getText();
				String eliminar = "DELETE FROM `bdd`.`alumnos` WHERE (`idalumnos` = ?)";
				try {
					ps = cin.prepareCall(eliminar);								//Buscar
					System.out.println("Eliminando");
					ps.setString(1, idalumnos);
					
					int eliminacion = ps.executeUpdate();							//Buscar coincidencia
					if(eliminacion>0) {											//Si encuentra conicidencia
						JOptionPane.showMessageDialog(null, "Registro eliminado", "bien", JOptionPane.QUESTION_MESSAGE,null);
						textField.setText("");			
						textField_1.setText("");	
						textField_2.setText(""); 		
						
						
					}else {
						JOptionPane.showMessageDialog(null, "Error al eliminar", "error", JOptionPane.ERROR_MESSAGE);
					}
				} catch (SQLException e3) {
					// TODO: handle exception
					e3.printStackTrace();
				}
			}
		});
		btnNewButton_2.setBounds(295, 205, 89, 23);
		panel.add(btnNewButton_2);
	}

}
